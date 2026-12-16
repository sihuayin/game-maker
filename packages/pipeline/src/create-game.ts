// **`createGame`：一条链串起来**（票 15 的落点；`docs/v2/03-claude-code.md §25` + R8）。
//
// ⚠️ 本包是**唯一**把新包串起来的地方（R11 的依赖图）—— 而它**够不着 `demo`**
//   （白名单里没有）：**站点装配不在这一层**，它归 CLI/MCP（票 16）。
//
// ⚠️ **两段，不是一段**（票 15 的 Q5）：检查点（R9）落在清单处，所以：
//   `runUnderstanding` 跑到 `asset-recipe.json` 为止并**定稿**（`run/v<N>/`）；
//   人在那一刻**改的就是磁盘上那一份**；`runBuild` 再把清单**从磁盘读回来**往下走。
//   ⚠️ 构建段**只吃 `runDir`** —— 这是 invariant 3「recipe 磁盘真相」的落点：
//     它**没有**内存里那份旧清单可以误用。
//
// ⚠️ **版本号由父（本层）显式分配、子步骤禁止自行计算**（票 15 的 Q16/Q17）：
//   首次 attempt 与 run 的 N 对齐，之后每次新 attempt 取下一个包版本 —— 而**算这个数的是这里**，
//   传给 `packAssets` 的 `version` 是**给它**的，它自己不许再算一遍。
import fs from "node:fs";
import path from "node:path";
import {
  auditConfigPipeline, auditReferences, DEFAULT_HUD_LINE_HEIGHT, carryOnError, CommandError, DESIGN_ATTEMPTS_FILE, designAttemptsOfError, formatIssues, GameDesignSpecSchema, ReferenceGameplaySchema, parseAssetPack,
  parseGameConfig, parseRecipe, QA_JUDGEMENTS, QAReportSchema, qaVerdict,
  buildMechanicCoverage, mechanicCoverageProblem, RUN_LEDGER_FORMAT, summarizeCalls, VISUAL_WORLD_ATTEMPTS_FILE, visualWorldAttemptsOfError,
  type AssetPackManifest, type AssetRecipe, type CharacterDNAFile, type GameConfig, type GameDesignSpec,
  type MechanicCoverageCore,
  type CommandResult, type GameIntentSpec, type LedgerCall, type MasterRatio, type Observation,
  type QAReport, type QaRunner, type RunLedger, type RuntimeProfileRef, type VisualWorldSpec,
} from "@game-maker/contracts";
import { analyzeReference, gameplayBasisHashes } from "@game-maker/vision";
import { analyzeIntent, compileCharacterDna, compileDesign } from "@game-maker/game-design";
import { DEFAULT_VIEWPORT, compileRuntime, decodePNG, designCoverageGate, emptyPaletteProblem, encodePNG, inspectPack, nextPackVersion, packAssets, planAssets, runTemporalAudit, verifyPack, type ImageTransport, type InspectData } from "@game-maker/assets";
// ⚠️ **合成器是这一层的默认值**（票 20 的 Q3）：`packages/qa` 的白名单只有 `contracts`，
//   而两个壳**不许**依赖它（`check-deps.mjs` 的 `ALLOWED`）⇒ 够得着它的**只有本包**，
//   而本包与 `qa` 那条边从票 07 起就画在图里了（今天它第一次被用上）。
import { pixelIntegrity, qaRunner, withPixelFindings } from "@game-maker/qa";
import { compileVisualDesign } from "@game-maker/visual-design";
import { RUN_ARTIFACT, flattenPlannerOutput, injectCharacterRef, jstr, readRunJson, writeIntentMd, writeJson, writeVisualWorld } from "./artifacts.js";
import { abandonRun, commitRun, openRun, parseRunVersion, type RunIdentity } from "./run.js";
import { manifestChecksumOf } from "./publish-gate.js";
import { buildQaFailureDelivery, writeDeliveryToReport } from "./delivery.js";

/** 两个上下游的口子（与各步自己的形状一致：`{baseUrl, apiKey}`）。 */
export type Transport = { baseUrl: string; apiKey: string };

/** 进度的**步**（票 15 的 Q6：步级，不是逐调用）。⚠️ 两段各报自己那几步。 */
export const UNDERSTANDING_STEPS = ["visual-world", "intent", "design", "character-dna", "visual-design", "recipe"] as const;
export const BUILD_STEPS = ["pack", "config", "qa"] as const;
export type CreateStep = (typeof UNDERSTANDING_STEPS)[number] | (typeof BUILD_STEPS)[number];
export type Progress = { step: CreateStep; index: number; total: number; detail?: string };

export type UnderstandingInput = {
  outRoot: string;
  /** 原始需求文本（原样字节进 `intent.md`）。 */
  requirement: string;
  /** 显式要求参考玩法时，不能静默走纯风格流程。 */
  gameplayReference?: { mode: "required"; record?: unknown };
  /** 风格参考图登记。第一阶段恰好 1 项（R18 的 `maxItems` 由**调用方**执行，不写进 schema）。 */
  styleReferences: readonly { path: string }[];
  /** 文本上游（理解层那五发都要它）。 */
  transport: Transport;
  /** 生图上游（**免费解析**；只用于规划期能力快照/参考图能力检查；不探测在线）。 */
  imageTransport?: ImageTransport;
  /**
   * 风格身份的**覆盖口**（票 08 的 R2-Q2：「参考图 basename 的 slug，由 CLI 生成」，
   * 而票 08 的播下把「`--style-id` 是覆盖口」留给了票 16）。不给就由 basename 推。
   * ⚠️ 它进 VWS 时是**强制覆盖**（模型照抄、这里换掉）—— 与 `style.id` 那条同款。
   */
  styleId?: string;
  /** 哪一代外壳。省略 ⇒ 注册表里那一个。 */
  runtimeProfile?: RuntimeProfileRef;
  /**
   * 外壳视口（D-01：**同一次调用**在理解 / 构建 / 站点各阶段必须是同一个数）。
   * 省略 ⇒ [[DEFAULT_VIEWPORT]]。⚠️ 它是外壳的常量，不由资源包 / VWS 推导。
   */
  viewport?: { w: number; h: number };
  fetchImpl?: typeof fetch;
  onProgress?: (p: Progress) => void;
  /** 参考图路径相对谁解析（默认 `process.cwd()`）。 */
  cwd?: string;
};

/** 第一段写下的那几项（相对 `outRoot`）。 */
export type UnderstandingPaths = {
  runDir: string; intentMd: string; visualWorld: string; gameIntent: string;
  gameDesign: string; characterDna: string; visualDesign: string; recipe: string; recipePlan: string;
};

/** 第二段写下的那几项。⚠️ `qaReport` 缺席 = **QA 没跑**（不是「跑了没问题」）。 */
export type BuildPaths = {
  runDir: string; packDir: string; config: string; qaReport?: string; ledger: string;
  /** 机制覆盖报告（v2；站点装配成功后才写）。 */
  mechanicCoverage?: string;
};

/**
 * **QA 那一格**（票 15 的 Q7/Q12 立的口子，票 20 定的默认值）。
 *
 * ⚠️ **不给 = 跑默认的合成器**（`packages/qa` 的 `qaRunner`）—— 不是「缺席」。
 *   票 15 当年把「不给 ⇒ 缺席」写成扩展点，理由是「`packages/qa` 还是空骨架（票 17-20）」；
 *   **那个理由在票 20 关掉的那一刻消失了**：三个族都在，而终点要求
 *   `run/v<N>/qa-report.json` **必须**在产物里。
 * ⚠️ **关掉它要显式写 `null`**，不能靠省略 —— `??` 那条又短又顺的写法**恰好**会把 `null`
 *   也换成默认值，于是「我只想测构建段」的调用方**以为**自己关掉了，而实际上没有。
 */
export type QaOption = QaRunner | null;

export type UnderstandingResult = {
  run: RunIdentity;
  visualWorld: VisualWorldSpec;
  intent: GameIntentSpec;
  design: GameDesignSpec;
  characterDna: CharacterDNAFile;
  recipe: AssetRecipe;
  /** 这一步写下的那几项（**相对 `outRoot`** 的路径 —— 与 `CommandResult` 同一条规矩）。 */
  paths: UnderstandingPaths;
  ledger: LedgerCall[];
};

function assertGameplayAssets(record:ReturnType<typeof ReferenceGameplaySchema.parse>,recipe:AssetRecipe,ledger?:LedgerCall[]):void {
  for(const item of record.hypotheses.filter(entry=>entry.status==='confirmed')) {
    if(item.assetRefs===undefined) throw new CommandError('invalid',`已确认玩法「${item.id}」缺少资源对应清单。`,ledger?{ledger}:undefined);
    for(const ref of item.assetRefs) {
      const asset=recipe.assets.find(entry=>entry.spec.id===ref.id);
      if(!asset) throw new CommandError('invalid',`已确认玩法「${item.id}」的资源 ${ref.id} 未进入资源清单。`,ledger?{ledger}:undefined);
      for(const name of ref.animations) if(asset.spec.kind !== 'animation' || !asset.spec.animations.some(animation=>animation.name===name))
        throw new CommandError('invalid',`已确认玩法「${item.id}」的资源 ${ref.id} 缺少动作 ${name}。`,ledger?{ledger}:undefined);
    }
  }
}

export type BuildInput = {
  outRoot: string;
  /** 那次运行的目录（绝对路径，或相对 `outRoot`）。 */
  runDir: string;
  /** 文本上游（drawlist 那一支要它）。 */
  transport: Transport;
  /** 生图上游。⚠️ 清单里有 `image` 资源而这里没给 ⇒ `packAssets` 会在开跑前拒（usage）。 */
  imageTransport?: ImageTransport;
  concurrency?: { text?: number; image?: number };
  /**
   * **QA 那一格**（票 20 的 Q3）：不给 ⇒ 跑 `@game-maker/qa` 的合成器；`null` ⇒ **关掉**。
   * ⚠️ 两个壳（CLI / MCP）**不许**依赖 `qa` ⇒ 它们**只能**走默认值这条路；
   *   显式传一个 runner 的口子是留给**测试**与将来的替换者的。
   */
  qa?: QaOption;
  fetchImpl?: typeof fetch;
  onProgress?: (p: Progress) => void;
  sourceDateEpoch?: number;
  /** 外壳视口 / HUD 行高（票 14：**外壳的常量**，由壳那一侧传）。省略用 `assets` 的默认值。 */
  viewport?: { w: number; h: number };
  hudLineHeight?: number;
  /**
   * `inspectPack` 的**测试注入口**（默认就是 `inspectPack`）。生产链不传；
   * 测试用它覆盖「inspect 抛错 ⇒ unavailable」那一档。
   */
  inspect?: (opts: { packDir: string; outRoot?: string }) => CommandResult;
  /**
   * `verifyPack` 的**测试注入口**（默认就是 `verifyPack`）。生产链不传。
   * ⚠️ 与 `inspect` 同一个理由：让测试能在「包刚写完、配置还没编」这一格上篡改一个文件，
   * 从而证明 `verifyPack` 真的**在链上、在这个位置**（而不是只被单元测试直接调过）。
   */
  verify?: (opts: { packDir: string; outRoot?: string }) => CommandResult;
  /** **复用已有包现场**（P0-02 v2 票 18）：透传给 `packAssets`，零文本/生图调用。 */
  reuseFrom?: string;
  /** **复用已有 config**（P0-02 v2 票 20）：pack 后、config 编译前读取；校验后直接写入 run，跳过 `compileRuntime`。 */
  reuseConfig?: string;
};

export type BuildResult = {
  gameId: string;
  runDir: string;
  runVersion: number;
  packVersion: number;
  manifest: AssetPackManifest;
  config: GameConfig;
  /** ⚠️ **缺席 = 没跑**（调用方显式写了 `null`）—— 不是「跑了但没问题」。 */
  qa?: QAReport;
  /**
   * **inspect 的结构化观察数据**（v3 终端摘要）。⚠️ 只在 inspect 成功、且 `data` 里至少有一格
   * 可用的结构化字段时出现；inspect 抛错或整份不可用 ⇒ **缺席**（不是空对象）。
   * ⚠️ 它不落盘、不进 qa 报告、不进 MCP 输出 —— 只是 pipeline 把已经算好的东西交给 CLI 去做摘要。
   */
  inspectData?: InspectData;
  /**
   * **母版那几发的比例读数**（票 39）。⚠️ 它是**观察**那一侧的东西：不阻断、不打分。
   * ⚠️ **缺席 = 这一次没量到**（清单里没有 `authoring[]`，或那几条都不是 `image` 源）——
   *   不是「量了、全对」（全对是 `match: true` 的记录，照样在数组里）。
   */
  masterRatios?: MasterRatio[];
  /** 机制覆盖核心（design/runtime/config + probe 占位）；站点装配成功后由壳补 subject 写盘。 */
  coverage?: MechanicCoverageCore;
  paths: BuildPaths;
  ledger: LedgerCall[];
};

/** 检查点（R9）那一刻给调用方看的东西：定稿的 run 目录 + **磁盘上那份清单**。 */
export type CheckpointContext = { runDir: string; recipePath: string; recipe: AssetRecipe };

export type CreateInput = UnderstandingInput &
  Omit<BuildInput, "outRoot" | "runDir" | "transport"> & {
    /**
     * **检查点**（R9 / 票 15 的 Q5）：给了就在「清单已定稿、构建还没开始」那一刻调它一次。
     * CLI 在这里问人（`--yes` 就不传）；**MCP 无交互 ⇒ 不传** ⇒ 等于自动跳过。
     * ⚠️ 它拿到的 `recipePath` 是**磁盘上那一份** —— 人在那一刻改的就是它，
     *   而构建段**重新从磁盘读**（invariant 3）。
     */
    onRecipe?: (ctx: CheckpointContext) => void | Promise<void>;
  };
/** ⚠️ 两段各有 `paths` ⇒ 这里**并起来**（两边的键不同，撞不上）。 */
export type CreateResult = Omit<UnderstandingResult, "paths"> &
  Omit<BuildResult, "gameId" | "runDir" | "runVersion" | "paths"> & {
    paths: UnderstandingPaths & BuildPaths;
  };

const rel = (outRoot: string, p: string): string => path.relative(outRoot, p).split(path.sep).join("/");
const why = (e: unknown): string => (e instanceof Error ? e.message : String(e));
/** ⚠️ `CommandResult.data` 是 `Record<string, unknown>`（两个壳都要它可序列化）⇒ 这一处收窄由我们负责。
 *  形状由 `asLedger` 保证（`LedgerCall | null` ⇒ `LedgerCall[]`）。 */
const ledgerOf = (data: Record<string, unknown>): LedgerCall[] => {
  // ⚠️ 两个键都要认：`planAssets` / `compileRuntime` 给的是 `ledger: asLedger(...)`（一发一笔），
  //   而 `packAssets` 给的是 `ledgerCalls`（**整个数组** —— 生图那几发都在里面）。
  const v = data["ledgerCalls"] ?? data["ledger"];
  return Array.isArray(v) ? (v as LedgerCall[]) : [];
};

/** ⚠️ `CommandResult.data` 是 `Record<string, unknown>` ⇒ 这一处的收窄同样由我们负责。
 *  **不是数组就是没量到**（`packAssets` 不传这个键），不猜。 */
const masterRatiosOf = (data: Record<string, unknown>): MasterRatio[] | undefined => {
  const v = data["masterRatios"];
  return Array.isArray(v) ? (v as MasterRatio[]) : undefined;
};

/**
 * 这一格到底跑不跑（票 20 的 Q3）。
 *
 * ⚠️ **「没给」与 `null` 要分得开**：`input.qa ?? qaRunner` 那一行又短又顺，而它**恰好**
 *   会把 `null` 也换成默认值 —— 读起来像「`null` 关掉了 QA」，实际没有。
 *   ⇒ 先认 `null`，再兜默认值。
 */
const qaRunnerOf = (q: QaOption | undefined): QaRunner | undefined =>
  q === null ? undefined : q ?? qaRunner;

/**
 * **判据失败或不完整 ⇒ 阻断**（R3 · 票 20 的 Q4；P0-02b · 票 09 补上 incomplete）。
 *
 * ⚠️ 闸看的是 **`failures` 里的 `error`** 与 **`checked` 是否满六条**，**不是 `qaVerdict`**
 *   （票 20 的 Q4 定的形状）：`qaVerdict` 是派生量，只用来把「跑了不行」与「没跑全」分成两句话。
 *   2026-10-22 票 09 裁定：**`incomplete` 也阻断发布** —— 「没查」不等于「通过」。
 *
 * ⚠️ 文案里**不能**出现「再抽一次」：判据说的是**产物**的问题（设计 / 清单 / 包 / 配置），
 *   而重抽一次改不了那些事实（与 `compileRuntime` 的业务校验同一条纪律）。
 * ⚠️ **报告路径要带上**：走异常那一路也丢不掉它（票 20 的 Q5 的明确要求）。
 */
function assertQaPassed(report: QAReport, reportPath: string): void {
  const hard = report.failures.filter((f) => f.severity === "error");
  // ⚠️ **incomplete 也拒**（P0-02b · 票 09）：`checked` 不满六条 = 「没查全」，
  //   而「没查」不等于「通过」（`qaVerdict` 的第三态存在的理由就是这个）。
  //   ⚠️ 错误仍然**赢过**缺跑：已知的阻断是可行动的，它不会因为还有一条没查而消失。
  const missing = QA_JUDGEMENTS.filter((j) => !report.checked.includes(j));
  if (hard.length === 0 && missing.length === 0) return;
  // ⚠️ **报告先落盘、再走到这里**（票 20 的 Q4）：判据说不行了，正是最该读它的时候。
  const reportNote = `\n⚠️ 报告已经落盘：${reportPath} —— 那是这一次运行的**诊断**`;
  if (hard.length > 0)
    throw new CommandError(
      "invalid",
      `QA 判据没过（${hard.length} 条硬失败，${qaVerdict(report)}）：\n`
      + hard.slice(0, 8).map((f) => `  · [${f.judgement}] ${f.target}：${f.detail.replace(/\n/g, "\n      ")}`).join("\n")
      + (missing.length === 0 ? "" : `\n⚠️ 另有 ${missing.length} 条判据没跑：${missing.join(" · ")}`)
      + reportNote + "，不是「再抽一次」的理由："
      + "判据说的是**产物**的问题，重抽改不了那些事实。\n"
      + "   要去的地方：设计层 / 资源清单 / 包（不是上游模型）。",
    );
  throw new CommandError(
    "invalid",
    `QA 没跑全（${report.checked.length}/${QA_JUDGEMENTS.length}）—— 没跑的：${missing.join(" · ")}。\n`
    + "**没查不等于通过**：发布闸拒绝一份不完整的 QA。\n"
    + reportNote + "；要让发布继续，得先把那几条判据真正跑起来（不是绕过闸门）。",
  );
}

/** `inspectPack.data` 的收窄（与 `ledgerOf` 同款纪律）。⚠️ 形状由 assets 的 `InspectData` 保证；
 *  这里只判断「有没有至少一格可用的结构化数据」—— 一格都没有 ⇒ 当作缺席，CLI 整块省略。 */
function inspectDataOf(data: Record<string, unknown>): InspectData | undefined {
  const usable = data["assets"] !== undefined || data["sourceSizes"] !== undefined
    || data["layerCoverage"] !== undefined || data["paletteUsage"] !== undefined;
  return usable ? (data as unknown as InspectData) : undefined;
}

/**
 * `--style` / MCP `stylePath` 变成一个**相对 `cwd` 的路径**（票 16 落地时撞上的那一条；
 * 2026-10-21 从 `cli.ts` 搬到本层，票 02 / P0-06：MCP 要给同一份输入同一条规则）。
 *
 * ⚠️ `visual-world.json` 里那一格**以它自身为基准**（`StyleReferencePath` 的规矩），
 *   所以调用方给的**绝对路径**会在 `analyzeReference` 那里被拒（「必须是相对路径」）。
 *   而下游（票 15 的 `stageUnderstanding`）会把它拷进 run、改写成 basename ——
 *   原始形状只需要「**相对 cwd、而且解析得到**」。
 */
export function styleRefOf(cwd: string, given: string): string {
  return path.relative(cwd, path.resolve(cwd, given)).split(path.sep).join("/") || ".";
}

/** 风格身份 = 参考图 basename 的 slug（票 08 的 R2-Q2：**由调用方生成**，模型照抄、这里强制覆盖）。 */
export function styleIdOf(referencePath: string): string {
  const base = path.basename(referencePath, path.extname(referencePath)).toLowerCase();
  const slug = base.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return slug === "" ? "style" : slug;
}

/**
 * **第一段：理解**（世界 → 意图 → 设计 → 基因 → 清单），到清单定稿为止。
 *
 * ⚠️ **它自己 `commitRun`** —— 因为检查点的落点就是「**已经定稿的 run**」：
 *   人要在那一刻看到 `run/v<N>/asset-recipe.json` 并可能改它。
 * ⚠️ 失败 ⇒ `abandonRun`（**改名留现场、不删**），现场里是**已经跑完那几步**的产物。
 */
export async function runUnderstanding(input: UnderstandingInput): Promise<UnderstandingResult> {
  const cwd = input.cwd ?? process.cwd();
  let gameplay: ReturnType<typeof ReferenceGameplaySchema.parse> | undefined;
  if (input.gameplayReference?.mode === "required") {
    if (!input.gameplayReference.record) throw new CommandError("invalid", "要求参考玩法，但缺少玩法分析记录。");
    const parsed = ReferenceGameplaySchema.safeParse(input.gameplayReference.record);
    if (!parsed.success) throw new CommandError("invalid", `玩法分析记录无效：${parsed.error.issues.map(issue=>issue.message).join("；")}`);
    gameplay = parsed.data;
    const confirmed = gameplay.hypotheses.filter(item=>item.status === "confirmed");
    if (!confirmed.length) throw new CommandError("invalid", "玩法分析记录没有已确认的玩法方案。");
    for (const item of confirmed) if (!item.intentRefs?.length) throw new CommandError("invalid", `已确认玩法「${item.id}」缺少意图对应项。`);
    for (const item of confirmed) if (item.assetRefs === undefined) throw new CommandError("invalid", `已确认玩法「${item.id}」缺少资源对应清单；如确无资源请明确填写空数组。`);
    for (const image of gameplay.images) if (!fs.existsSync(path.resolve(cwd,image.path))) throw new CommandError("invalid", `玩法参考图片不存在：${image.path}`);
    const hashes=gameplayBasisHashes(gameplay,input.requirement,cwd);
    for(const item of confirmed) if(!item.basisHash || item.basisHash!==hashes[item.id]) throw new CommandError("invalid",`玩法「${item.id}」的依据或需求已变化，需要重新确认。`);
  }
  const t0 = Date.now();
  const run = openRun(input.outRoot);
  const ledger: LedgerCall[] = [];
  const total = UNDERSTANDING_STEPS.length;
  let gameId: string | undefined;
  const say = (step: CreateStep) =>
    input.onProgress?.({ step, index: UNDERSTANDING_STEPS.indexOf(step as never) + 1, total });

  try {
    // ⚠️ **输入先落地**（原样字节）：它是复现一次运行的前提，与任何上游调用无关。
    writeIntentMd(run.tmpDir, input.requirement);
    if (gameplay) {
      const images = gameplay.images.map((item,index)=>{
        const source = path.resolve(cwd,item.path);
        const name = `gameplay-reference-${index+1}${path.extname(source)}`;
        fs.copyFileSync(source,path.join(run.tmpDir,name));
        return {...item,path:name};
      });
      writeJson(path.join(run.tmpDir,"reference-gameplay.json"),{...gameplay,images});
    }

    say("visual-world");
    // ── 票 04：确定性色板需要**已解码的参考图像素** ─────────────────────────────
    // ⚠️ `vision` 只许依赖 `contracts`（R11）⇒ PNG 解码在**本层**做（本包够得着 `assets`）。
    // ⚠️ 只支持 PNG：确定性提取不能靠猜 jpg/webp 的像素。非 PNG 在**第一笔上游之前**拒，
    //   报一句人能做得到的事（转成 PNG）。
    if (input.styleReferences.length !== 1)
      throw new CommandError("usage", `第一阶段恰好要 1 张参考图，给了 ${input.styleReferences.length} 张（R18）。`);
    const refAbs = path.resolve(cwd, input.styleReferences[0]!.path);
    if (path.extname(refAbs).toLowerCase() !== ".png")
      throw new CommandError(
        "usage",
        `确定性色板提取只支持 PNG 参考图，而这张是 "${path.extname(refAbs) || "（无扩展名）"}"` +
        " —— 请先把参考图转成 PNG（jpg/webp 的像素解码没有实现，猜一个色板会让可复现性失效）。",
      );
    const referencePixels = decodePNG(fs.readFileSync(refAbs));
    const world = await analyzeReference({
      styleReferences: input.styleReferences as { path: string }[],
      referencePixels,
      requirementText: input.requirement,
      styleId: input.styleId ?? styleIdOf(input.styleReferences[0]!.path),
      // ⚠️ 那几条相对路径**相对谁**由调用方说 —— 而 `createGame` 的那个 `cwd` 与**进程**的
      //   可以不是同一个（测试里就不是）⇒ 一路传下去，别让 core 读全局状态。
      cwd,
      transport: input.transport,
      ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    });
    ledger.push(...(world.ledger ?? []));
    const vws = writeVisualWorld(run.tmpDir, world.spec, cwd);

    // ⚠️ **空色板必须在这里停住**（CAP-SPEC-17 / 人裁 2026-10-21）：色板是**上一发**（analyze-reference）
    //   的产物，所以不能要求「在产出色板之前」拒；但它必须在 **analyze-intent 及其后每一发付费调用之前**拒。
    //   ⚠️ 先 `writeVisualWorld` 再判：失败现场里要留得下那份空色板的 VWS（诊断对象不许被自己弄丢）。
    //   ⚠️ 账跟着异常走（`analyze-reference` **已经付过**）：与 `assertQaPassed` 同一条纪律。
    const emptyPalette = emptyPaletteProblem(vws.style.palette, "这个世界");
    if (emptyPalette !== null) throw new CommandError("invalid", emptyPalette, { ledger });

    say("intent");
    const confirmed = gameplay?.hypotheses.filter(item=>item.status === "confirmed") ?? [];
    const confirmedText = confirmed.map(item=>`- ${item.description}（对应意图：${item.intentRefs!.map(ref=>`${ref.kind}:${ref.id}`).join("、")}）`).join("\n");
    const intent = await analyzeIntent({
      requirementText: confirmedText ? `${input.requirement}\n\n以下是用户确认的参考玩法（保留对应意图标识）：\n${confirmedText}` : input.requirement,
      transport: input.transport,
      ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    });
    ledger.push(...(intent.ledger ?? []));
    writeJson(path.join(run.tmpDir, RUN_ARTIFACT.gameIntent), intent.spec);
    for(const item of confirmed) for(const ref of item.intentRefs!) {
      const entries = ref.kind === "mechanic" ? intent.spec.mechanics : intent.spec.entities;
      if(!entries.some(entry=>entry.id === ref.id)) throw new CommandError("invalid", `已确认玩法「${item.id}」在意图阶段缺少 ${ref.kind}:${ref.id}。`, {ledger});
    }

    say("design");
    // ⚠️ 这一步可能抛 `DesignRejectedError`（R12：**那份设计做不出来**）——
    //   那是**一条结论**，不是「模型没干好」；本层照原样放它过去（两个壳各自渲染它）。
    const design = await compileDesign({
      intent: intent.spec,
      vws: world.spec,
      ...(input.runtimeProfile !== undefined ? { runtimeProfile: input.runtimeProfile } : {}),
      transport: input.transport,
      ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    });
    ledger.push(...(design.ledger ?? []));
    writeJson(path.join(run.tmpDir, RUN_ARTIFACT.gameDesign), design.spec);

    say("character-dna");
    const dna = await compileCharacterDna({
      design: design.spec,
      vws: world.spec,
      transport: input.transport,
      ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    });
    ledger.push(...(dna.ledger ?? []));
    writeJson(path.join(run.tmpDir, RUN_ARTIFACT.characterDna), dna.file);

    say("visual-design");
    // ⚠️ 旁轨（visual-design-impl-v1 票 06）：确定性布局 → VDS → SVG → PNG，**纯计算**、不闸主链。
    //   失败抛 `CommandError("invalid")`（validator 判据），但产物只写 staging、骑 `commitRun` 的单次
    //   rename 原子落、免费继承「失败不占号」。`visual-design/{svg,preview}/` 子树无需注册（骑 rename）。
    const vdc = compileVisualDesign({ design: design.spec, vws: world.spec, viewport: input.viewport ?? DEFAULT_VIEWPORT });
    writeJson(path.join(run.tmpDir, RUN_ARTIFACT.visualDesign), vdc.vds);
    fs.mkdirSync(path.join(run.tmpDir, "visual-design/svg"), { recursive: true });
    fs.mkdirSync(path.join(run.tmpDir, "visual-design/preview"), { recursive: true });
    fs.writeFileSync(path.join(run.tmpDir, "visual-design/svg/scene.svg"), vdc.svg);
    fs.writeFileSync(path.join(run.tmpDir, "visual-design/preview/scene.png"), encodePNG(vdc.png));

    say("recipe");
    // ⚠️ 规划那一步是**文件进出**的（它吃 `designPath` / `visualWorldPath`，写 `<id>/recipes/`）——
    //   所以这里把它指到 staging，而**不是**给它一个不存在的 run 目录（那时 id 还不知道）。
    const planned = await planAssets({
      designPath: path.join(run.tmpDir, RUN_ARTIFACT.gameDesign),
      visualWorldPath: path.join(run.tmpDir, RUN_ARTIFACT.visualWorld),
      outRoot: run.tmpDir,
      transport: input.transport,
      ...(input.viewport !== undefined ? { viewport: input.viewport } : {}),
      ...(input.imageTransport !== undefined ? { imageTransport: input.imageTransport } : {}),
      ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    });
    ledger.push(...ledgerOf(planned.data));

    // ── 清单：注入 `characterRef`（Q13）→ **重过契约** → 摊平并改名 ──────────
    const recipeFile = path.join(run.tmpDir, planned.artifacts[0]!.path);
    const injected = injectCharacterRef(readRunJson(run.tmpDir, path.relative(run.tmpDir, recipeFile)) as Record<string, unknown>);
    const checked = parseRecipe(injected);
    if (!checked.ok)
      throw new Error(
        `清单过不了契约（注入 \`characterRef\` 之后又验了一遍）：${checked.errors.slice(0, 4).join("；")}`,
      );
    if(gameplay) assertGameplayAssets(gameplay,checked.value,ledger);
    gameId = checked.value.id;
    flattenPlannerOutput(run.tmpDir, gameId, recipeFile);
    writeJson(path.join(run.tmpDir, RUN_ARTIFACT.recipe), injected);

    const identity = commitRun(run, gameId);
    writeRunLedger(identity, ledger, Date.now() - t0);
    return {
      run: identity,
      visualWorld: vws,
      intent: intent.spec,
      design: design.spec,
      characterDna: dna.file,
      recipe: checked.value,
      paths: {
        runDir: rel(input.outRoot, identity.dir),
        intentMd: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.intentMd)),
        visualWorld: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.visualWorld)),
        gameIntent: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.gameIntent)),
        gameDesign: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.gameDesign)),
        characterDna: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.characterDna)),
        visualDesign: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.visualDesign)),
        recipe: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.recipe)),
        recipePlan: rel(input.outRoot, path.join(identity.dir, RUN_ARTIFACT.recipePlan)),
      },
      ledger,
    };
  } catch (e) {
    // ⚠️ **被拒的设计也要留现场**（票 55「被拒的设计一个字都不落盘」）：`compile-design` 那一圈
    //   每一发**模型自己写下的入参**挂在异常上带到这儿，先落进暂存目录 —— 再靠下面那次 `rename`
    //   跟着进失败现场。⚠️ **位置有讲究**：必须在 `abandonRun` **之前**（那一刻它还在 `run.tmpDir` 里），
    //   而**成功路径结构性碰不到它**（不抛就没有那一份东西 ⇒ 阴性判据是**结构性**成立，不是靠测试守出来的）。
    //   ⚠️ **best-effort**：写盘失败就吞掉 —— 诊断产物**不许**把诊断对象弄丢（同 `carryOnError`
    //   挂不上时的处置：那是本末倒置）。
    const designAttempts = designAttemptsOfError(e);
    if (designAttempts !== undefined) {
      try { writeJson(path.join(run.tmpDir, DESIGN_ATTEMPTS_FILE), designAttempts); } catch { /* 写不下就算了 */ }
    }
    // ⚠️ **理解层第一步也一样**（票 60「`analyze-reference` 失败时模型写的东西一个字都不留」）：
    //   同一处病、住另一步 —— 同一套机制、**另一个键**（读法照旧**按能力、不按类**）。
    //   ⚠️ 这一条**必须**在这里，因为第十次真跑正是**死在第一步**：`try` 从 `analyzeReference`
    //   之前就开始 ⇒ 那条路确确实实走得到（现场里那份 `intent.md` 就是证据）。
    //   ⚠️ **不写空容器**：`visualWorldAttemptsOfError` 只在一圈里**至少拿到过一份入参**时才回东西
    //   （`carriedAttempts` 的空场合 ⇒ 连键都不加）—— 与 `attempts` 的 `.min(1)` 是同一件事的两侧。
    const visualWorldAttempts = visualWorldAttemptsOfError(e);
    if (visualWorldAttempts !== undefined) {
      try { writeJson(path.join(run.tmpDir, VISUAL_WORLD_ATTEMPTS_FILE), visualWorldAttempts); } catch { /* 写不下就算了 */ }
    }
    // ⚠️ **失败留现场**（image-route-v1 的 ①）：改名、不删；现场路径挂在异常上（与 `pack` 同款，
    //   两个壳各自渲染）—— 里面是**已经跑完那几步**的产物，看一眼就知道断在哪一步。
    const site = abandonRun(run, { why: why(e), ...(gameId !== undefined ? { gameId } : {}) });
    // ⚠️ 与 `pack` 同一条路（票 48 的约束 2）：挂上就走，冻过的异常挂不上也不吞原异常。
    if (site !== undefined) carryOnError(e, { failureDir: site });
    throw e;
  }
}

/** inspect 失败的 `unavailable` 理由：自包含，但不把绝对路径/堆栈/内部细节写进持久化报告。 */
function inspectUnavailableReason(e: unknown, _packDir: string): string {
  // ⚠️ 只留**类别**，不留 message（它可以带绝对路径）—— 要定位就手动跑 `game-maker inspect`。
  const category = e instanceof CommandError ? e.kind : "包内产物读取/解码失败";
  return `inspect 未能完成（${category}）—— 观察不可用，但不影响 QA 判定`;
}

/**
 * **第二段：构建**（清单 → 包 → 配置 → QA）。
 *
 * ⚠️ **只吃 `runDir`**：清单、风格、参考图、基因**一概从磁盘读回** —— R10「人可改」要的就是这个。
 * ⚠️ **两条判据**（票 15 的 Q11）：① 清单里的 `id` 与运行目录的 `gameId` **不一致 ⇒ 拒**；
 *   ② 照跑 `parseRecipe`（清单可能被人改过）。
 * ⚠️ **QA 默认跑**（票 20 的 Q3）：`input.qa` 省略 ⇒ 用 `@game-maker/qa` 的合成器；
 *   显式 `null` ⇒ 关掉。它的硬失败在**报告落盘之后**抛 `invalid`（见 `assertQaPassed`）。
 */
/** 复用 config 的校验（P0-02 v2 票 20）：schema 必须过，且所有 asset 引用都在新 pack manifest 里。
 *  ⚠️ 纯函数：不读盘、不写盘；CLI/runBuild 负责读取与原子写入。 */
export function parseReusedConfig(raw: unknown, manifest: AssetPackManifest): GameConfig {
  const parsed = parseGameConfig(raw);
  if (!parsed.ok) throw new CommandError("invalid", `reuseConfig 不过 game-config/v1：${parsed.errors.slice(0, 4).join("；")}`);
  const refs = auditReferences(parsed.value, manifest).filter((i) => i.severity === "error");
  if (refs.length > 0)
    throw new CommandError("invalid", `reuseConfig 的引用校验失败：${refs.slice(0, 6).map((i) => `${i.where}: ${i.message}`).join("；")}`);
  return parsed.value;
}

export async function runBuild(input: BuildInput): Promise<BuildResult> {
  const runDir = path.isAbsolute(input.runDir) ? input.runDir : path.join(input.outRoot, input.runDir);
  const runVersion = parseRunVersion(runDir);
  const gameId = path.basename(path.dirname(path.dirname(runDir)));

  const recipePath = path.join(runDir, RUN_ARTIFACT.recipe);
  const parsed = parseRecipe(readRunJson(runDir, RUN_ARTIFACT.recipe));
  if (!parsed.ok)
    throw new Error(
      `清单过不了契约（人改过的那一份也算）：${parsed.errors.slice(0, 4).join("；")}`,
    );
  const gameplayPath=path.join(runDir,'reference-gameplay.json');
  if(fs.existsSync(gameplayPath)) {
    const record=ReferenceGameplaySchema.safeParse(readRunJson(runDir,'reference-gameplay.json'));
    if(!record.success) throw new CommandError('invalid',`玩法分析记录无效：${record.error.issues.map(issue=>issue.message).join('；')}`);
    assertGameplayAssets(record.data,parsed.value);
  }
  // ⚠️ **invariant 1（Run 身份）**：目录名就是这次运行的身份，而 `pack`/`site` 都按清单的 `id`
  //   建自己的树 ⇒ 不一致会把**同一次运行的产物劈到两个 gameId 下**。
  if (parsed.value.id !== gameId)
    throw new Error(
      `清单里的 \`id\`（"${parsed.value.id}"）与这次运行的目录名（"${gameId}"）**不一致**。\n` +
      "⚠️ 目录名是这次运行的身份，而 `pack` / `site` 都按清单的 `id` 建自己的树 —— " +
      "不一致会把同一次运行的产物劈到两个 gameId 下。⇒ 要么把清单改回来，要么**重开一次运行**。",
    );

  // ⚠️ **首次 attempt 与 run 的 N 对齐**（Q16 β / Q17）：包目录还没被这一次运行占过，就用同一个 N；
  //   已经被占过（人改过清单再跑 / 上一次构建成功过）⇒ **由这里**分配下一个 N 并**显式传下去**。
  const packVersion = fs.existsSync(path.join(input.outRoot, gameId, "pack", `v${runVersion}`))
    ? nextPackVersion(input.outRoot, gameId)
    : runVersion;

  // ⚠️ **设计 → 清单的覆盖闸**（CAP-SPEC-12）—— 构建段也查一次：清单是**磁盘真相**（人可改），
  //   规划期那次查不到「人后来又删了一件」。放在 `packAssets` 之前 ⇒ 缺资源时不烧生图的钱。
  const designParsed = GameDesignSpecSchema.safeParse(readRunJson(runDir, RUN_ARTIFACT.gameDesign));
  if (!designParsed.success)
    throw new Error(
      `设计过不了契约（构建段读回的那一份）：${formatIssues(designParsed.error).slice(0, 4).join("；")}`,
    );
  const coverageError = designCoverageGate(parsed.value, designParsed.data);
  if (coverageError !== null) throw new CommandError("invalid", coverageError);

  const t0 = Date.now();
  const ledger: LedgerCall[] = [];
  const runner = qaRunnerOf(input.qa);
  const total = BUILD_STEPS.length + (runner === undefined ? -1 : 0);
  const say = (step: CreateStep) =>
    input.onProgress?.({ step, index: BUILD_STEPS.indexOf(step as never) + 1, total });

  say("pack");
  const packed = await packAssets({
    recipePath,
    outRoot: input.outRoot,
    transport: input.transport,
    version: packVersion,
    // ⚠️ **包内那份 VWS**（Q15 α）：与清单同目录 ⇒ 这是一个常数相对路径。
    visualWorldPath: RUN_ARTIFACT.visualWorld,
    ...(input.imageTransport !== undefined ? { imageTransport: input.imageTransport } : {}),
    ...(input.concurrency !== undefined ? { concurrency: input.concurrency } : {}),
    ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    ...(input.reuseFrom !== undefined ? { reuseFrom: input.reuseFrom } : {}),
    ...(input.onProgress !== undefined
      ? { onProgress: (done, all, assetId) => input.onProgress!({ step: "pack", index: 1, total, detail: `${assetId}（${done}/${all}）` }) }
      : {}),
  });
  ledger.push(...ledgerOf(packed.data));
  // ⚠️ **母版比例的观察要跟着走**（票 39 的 Q1 ①）：`build` / `create --yes` 两条路的 summary
  //   **各拼各的**（不复用 `pack` 那条命令的 summary）—— 不在这里接一下，人在整链路上就一个字
  //   都看不到它，而「偏差仍可追溯」正是这次裁定的验收重点。
  const masterRatios = masterRatiosOf(packed.data);
  const packDir = path.join(input.outRoot, packed.artifacts[0]!.path);

  // ⚠️ **包完整性入链**（CAP-ASSET-06 / 人裁 2026-10-21）：`packAssets` 成功之后、`compileRuntime` /
  //   QA / site **之前**，逐文件对一遍 checksum。失败 ⇒ `invalid`（退出码 4），不产 config / QA / site。
  //   ⚠️ **只做这一次**（全量 checksum 不重复）；包已经落盘、原样保留 —— 被篡改的那份就是诊断现场。
  //   ⚠️ 放在 `say("config")` 之前：进度条上它就是「包之后的第一件事」，不是配置的一部分。
  (input.verify ?? verifyPack)({ packDir, outRoot: input.outRoot });

  // ⚠️ 包 manifest 在 config 之前读回来（P0-02 v2 票 20）：复用 config 时要用它核对 asset 引用。
  const manifest = parseAssetPack(readRunJson(packDir, "manifest.json"));
  if (!manifest.ok) throw new Error(`包里的 manifest 读不回来：${manifest.errors.slice(0, 3).join("；")}`);

  say("config");
  // ⚠️ 配置编译器也是**文件进出**的（它写 `<outRoot>/<id>/game-configs/`）—— 同样先落 staging，
  //   再把那一个文件搬进 run（§13 要的是 `run/v<N>/game-config.json`）。
  //   ⚠️ **它是「最新一次 attempt 的」那一份**：重跑构建会覆盖它（run 的目录名不再变），
  //   而历次 attempt 各自的配置本来就能从各自的包重编译出来（派生量，不丢信息）。
  //   ⚠️ **复用 config**（P0-02 v2 票 20）：给了 `reuseConfig` 就跳过编译，校验后原子写入 run。
  let configPath: string;
  if (input.reuseConfig !== undefined) {
    const reusePath = path.resolve(input.reuseConfig);
    let raw: unknown;
    try { raw = JSON.parse(fs.readFileSync(reusePath, "utf8")); }
    catch (e) { throw new CommandError("invalid", `reuseConfig 读不出 JSON（${reusePath}）：${e instanceof Error ? e.message : String(e)}`); }
    const reused = parseReusedConfig(raw, manifest.value);
    configPath = path.join(runDir, RUN_ARTIFACT.config);
    const tmp = `${configPath}.tmp-${process.pid}`;
    try {
      writeJson(tmp, reused);
      fs.renameSync(tmp, configPath);
    } catch (e) {
      try { fs.rmSync(tmp, { force: true }); } catch {}
      throw e;
    }
  } else {
    const staging = fs.mkdtempSync(path.join(input.outRoot, ".config-"));
    try {
      const compiled = await compileRuntime({
        designPath: path.join(runDir, RUN_ARTIFACT.gameDesign),
        packDir,
        outRoot: staging,
        transport: input.transport,
        ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
        ...(input.viewport !== undefined ? { viewport: input.viewport } : {}),
        ...(input.hudLineHeight !== undefined ? { hudLineHeight: input.hudLineHeight } : {}),
      });
      ledger.push(...ledgerOf(compiled.data));
      const produced = path.join(staging, compiled.artifacts[0]!.path);
      configPath = path.join(runDir, RUN_ARTIFACT.config);
      fs.renameSync(produced, configPath);
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }

  // ⚠️ 两份都**从磁盘读回来**（Q6 的「对象 + 路径都给」里那半个「对象」）：
  //   它们刚刚才被写下去，而读回来的那个形状才是**判据认过**的那一份。
  const config = parseGameConfig(readRunJson(runDir, RUN_ARTIFACT.config));
  if (!config.ok) throw new Error(`刚写下的 config 读不回来：${config.errors.slice(0, 3).join("；")}`);

  // ── ⚠️ **汇合点的统一确定性复验**（P1 · Q5：design-to-config-residual-audit-v1 票 05）──────
  //
  //   ⚠️ **两条路径都在这里汇合**：`reuseConfig`（只过了 schema + 引用族）与 `compileRuntime`
  //   （过完自己的审计再落盘）。以前汇合点**什么都不跑** ⇒ 人工改配置 / 改清单复验时，
  //   引用族以外的确定性判据全被绕过（屏幕空间、身份、层覆盖、kind 锁……）。
  //   ⇒ 只调 `auditConfigPipeline` 那**一个**入口：两条路径同一份实现、同一个顺序。
  //   ⚠️ 取 `deterministic` 那一档：编译路径已经在重采样循环里跑过 `resampleable`，
  //      这里再跑一次是**幂等**的；而 `reuseConfig` 没有重采样可言 ⇒ 直接硬失败、不落盘。
  //   ⚠️ 多关卡：`BuildInput` 今天没有 `levelId`，与 `compileRuntime` 一致取 `levels[0]`
  //      （多关卡贯通是已知限制，另立 effort）。
  const pipelineIssues = auditConfigPipeline(config.value, {
    manifest: manifest.value,
    design: designParsed.data,
    levelId: designParsed.data.levels[0]?.id,
    viewport: input.viewport ?? DEFAULT_VIEWPORT,
    ...(input.hudLineHeight !== undefined ? { hudLineHeight: input.hudLineHeight } : {}),
  }).deterministic.filter((i) => i.severity === "error");
  if (pipelineIssues.length > 0)
    throw new CommandError("invalid",
      `运行目录里的 config **过不了确定性复验**（${pipelineIssues.length} 条硬失败；reuseConfig 与编译两条路径共用这一关）：\n` +
      pipelineIssues.slice(0, 6).map((i) => `  · ${i.where}: ${i.message}`).join("\n") +
      "\n⚠️ 这一关不重采样、不落盘 —— 改配置、布局或清单，不是再去抽一次 config。");

  // ── I-01：可信时序输入接线（两条路径共用；只接通、不消费）──────────────────────
  //   ⚠️ `reuseConfig` 与 `compileRuntime` 都经过这里；同一位置、同一顺序。
  //   ⚠️ 结果按 I01-04 Q8=A 丢弃；时序 IE 不产 issue、不改 Verdict、不阻断。
  runTemporalAudit({ config: config.value, manifest: manifest.value, packDir });

  // ── QA：**默认跑**（票 20 的 Q3），而它的硬失败**阻断**（R3 · 票 20 的 Q4）──────────
  let qa: QAReport | undefined;
  let inspectData: InspectData | undefined;
  let coverage: MechanicCoverageCore | undefined;
  if (runner !== undefined) {
    say("qa");
    // ⚠️ **免费 inspect 观察**（v3 视觉 QA 接口）：pack 已经落盘；只报数、不判。
    //   抛错 ⇒ unavailable + build 继续（观察不阻断；绝不伪装成 ok）。
    let inspectObservation: Observation;
    // ⚠️ **票 04**：像素阈值只吃 `inspectPack` 已经算好的度量（不重扫 PNG、不加字段）。
    //   没拿到结构化数据 ⇒ 长宽比在观察里写「没跑（unavailable）」，不冒充通过。
    let pixel = pixelIntegrity({});
    try {
      const inspected = (input.inspect ?? inspectPack)({ packDir });
      inspectData = inspectDataOf(inspected.data);
      pixel = pixelIntegrity(inspectData ?? {});
      // ⚠️ 观察行**追加**在 inspect 自己的摘要之后：原摘要（含色板外原始读数）一个字不改。
      inspectObservation = {
        source: "inspect", outcome: "ok",
        lines: [...inspected.summary, ...pixel.observationLines],
      };
    } catch (e) {
      inspectObservation = { source: "inspect", outcome: "unavailable", reason: inspectUnavailableReason(e, packDir) };
    }
    // ⚠️ **四份产物的路径逐个传**（票 19 的 Q4/Q11）：QA 不自己拼文件名 ——
    //   那九个名字的家是本模块的 `RUN_ARTIFACT`，而 `packages/qa` 的白名单只有 `contracts`。
    const produced = withPixelFindings(await runner({
      runDir, packDir, gameId,
      // ⚠️ **外壳视口与 `compileRuntime` 同值**（P0-02a）：层覆盖判据要它，而 QA 推不出来。
      //   默认值也只在这里取一次 —— 与上面 config 那一步读的是同一个 `input.viewport ?? DEFAULT_VIEWPORT`。
      viewport: input.viewport ?? DEFAULT_VIEWPORT,
      configPath: path.join(runDir, RUN_ARTIFACT.config),
      intentPath: path.join(runDir, RUN_ARTIFACT.gameIntent),
      designPath: path.join(runDir, RUN_ARTIFACT.gameDesign),
      recipePath: path.join(runDir, RUN_ARTIFACT.recipe),
      vdsPath: path.join(runDir, RUN_ARTIFACT.visualDesign),
      inspectObservation,
    }), pixel.findings);
    // ⚠️ **先过一遍它自己的契约**（票 20 的 Q4 的第 2 步）：落一份**过不了 schema** 的报告，
    //   等于让下游（修复循环）拿到它解析不了的东西 —— 而今天不炸，只因为没人 parse 它。
    //   ⚠️ 这一条**不是**给模型兜底的：报告是我们自己拼的 ⇒ 不过就是**我们的 bug**，
    //     所以文案里不说「再去抽一次」。
    // ⚠️ **报告自带包身份**（P0-02b · 票 09）：由 pipeline 注入，**覆盖** runner 自带的
    //   任何 `subject` —— 身份只有一个来源，就是这里读回来的那份 manifest。
    //   `manifestChecksum` 绑住 `manifest.json` 的原始字节（声明 + `files[]` 列表）。
    const checkedReport = QAReportSchema.safeParse({
      ...produced,
      subject: {
        packId: manifest.value.id,
        packVersion: manifest.value.version,
        manifestChecksum: manifestChecksumOf(packDir),
      },
    });
    if (!checkedReport.success)
      throw new CommandError("invalid",
        "装配出来的 QA 报告过不了 `qa-report/v1` —— ⚠️ 这是本仓库自己的 bug，不是模型的："
        + `${formatIssues(checkedReport.error).slice(0, 4).join("；")}`);
    qa = checkedReport.data;
    // ⚠️ **落盘在阻断之前**（票 20 的 Q4 定死的顺序）：报告是判据的**产出**，也是这一次运行的
    //   **诊断** —— 判据说不行了，正是最该读它的时候。
    //   ⚠️ 与「配置过不了校验就**不落盘**」那条不冲突：坏配置是**输入**，报告是**诊断**。
    const qaReportPath = path.join(runDir, RUN_ARTIFACT.qaReport);
    writeJson(qaReportPath, qa);
    // ⚠️ **交付验收：QA 段失败要提前落 `delivery`**（fpvs-v1-p1 票 08 / 票 04 Q4）—— 站点还没装配、
    //   试玩还没跑，但「这一版交付结论 = fail」**现在就确定**，不必等站点（它根本跑不到）。
    //   ⚠️ `qaStatus` 由 `qaVerdict` 定：`incomplete`（判据没跑全）≠ `fail`（确定性硬失败 / 机制覆盖缺）。
    //   收尾异常**不覆盖原始失败**：delivery 写不下也把 QA/机制的失败原样抛出去（票 04 Q4 末行）。
    const qaDeliveryStatus = qaVerdict(qa) === "incomplete" ? "incomplete" : "fail";
    try {
      assertQaPassed(qa, rel(input.outRoot, qaReportPath));

      // ── 机制覆盖门禁（票 08）：六判据是**产物级**，这一条是**机制级**端到端能力 ——
      //   每条设计声明要做的机制，设计/运行时/QA 三层缺一即拒（FR-07 末：单条失败不被总体掩盖）。
      //   ⚠️ 接在 `assertQaPassed` 之后：六判据先放行，再查「机制齐不齐」。
      coverage = buildMechanicCoverage(designParsed.data, config.value);
      const coverageProblem = mechanicCoverageProblem(coverage);
      if (coverageProblem !== undefined)
        throw new CommandError("invalid", coverageProblem);
    } catch (e) {
      try {
        writeDeliveryToReport(runDir, buildQaFailureDelivery({
          outRoot: input.outRoot, runDir, packDir, manifest: manifest.value, configPath,
          qaStatus: qaDeliveryStatus,
        }));
      } catch {
        // 收尾异常不覆盖原始失败（票 04 Q4 末行）。
      }
      throw e;
    }
  }

  // ⚠️ **链级并集**（Q14）：理解段那几发 ∪ 这一次构建的（包 + 配置）。
  //   包那份 `ledger.json` 照旧是**包的收据**（跟包走、被 verify 校验）—— 两者口径不同，见契约的文件头。
  const prior = readRunLedger(runDir);
  const union = [...prior, ...ledger];
  writeRunLedger({ gameId, version: runVersion, dir: runDir }, union, Date.now() - t0);

  return {
    gameId, runDir, runVersion, packVersion,
    manifest: manifest.value,
    config: config.value,
    ...(qa !== undefined ? { qa } : {}),
    ...(inspectData === undefined ? {} : { inspectData }),
    ...(masterRatios === undefined ? {} : { masterRatios }),
    ...(coverage === undefined ? {} : { coverage }),
    paths: {
      runDir, packDir,
      config: path.join(runDir, RUN_ARTIFACT.config),
      ...(qa !== undefined ? { qaReport: path.join(runDir, RUN_ARTIFACT.qaReport) } : {}),
      ...(coverage === undefined ? {} : { mechanicCoverage: path.join(runDir, RUN_ARTIFACT.mechanicCoverage) }),
      ledger: path.join(runDir, RUN_ARTIFACT.ledger),
    },
    ledger: union,
  };
}

/**
 * **一次完整的创建**（§25）：两段串起来。
 *
 * ⚠️ **检查点是可选的糖**：给了 `onRecipe` 就在清单定稿之后停一下（CLI 在两段之间问人）；
 *   **MCP 无交互** ⇒ 不传它 ⇒ 直接串完（等于自动跳过检查点）。
 */
export async function createGame(input: CreateInput): Promise<CreateResult> {
  const understanding = await runUnderstanding(input);
  input.onRecipe?.({
    runDir: understanding.run.dir,
    recipePath: path.join(understanding.run.dir, RUN_ARTIFACT.recipe),
    recipe: understanding.recipe,
  });
  const built = await runBuild({
    outRoot: input.outRoot,
    runDir: understanding.run.dir,
    transport: input.transport,
    ...(input.imageTransport !== undefined ? { imageTransport: input.imageTransport } : {}),
    ...(input.concurrency !== undefined ? { concurrency: input.concurrency } : {}),
    ...(input.qa !== undefined ? { qa: input.qa } : {}),
    ...(input.fetchImpl !== undefined ? { fetchImpl: input.fetchImpl } : {}),
    ...(input.onProgress !== undefined ? { onProgress: input.onProgress } : {}),
    ...(input.sourceDateEpoch !== undefined ? { sourceDateEpoch: input.sourceDateEpoch } : {}),
    ...(input.viewport !== undefined ? { viewport: input.viewport } : {}),
    ...(input.hudLineHeight !== undefined ? { hudLineHeight: input.hudLineHeight } : {}),
  });
  return { ...understanding, ...built, paths: { ...understanding.paths, ...built.paths } };
}

// ── `run/v<N>/ledger.json`（链级那份，票 15 的 Q14）──────────────────────────
// ⚠️ 它**不是**包里那份的拷贝/缩略：两份**口径不同**（见 `run-ledger.ts` 的文件头）。
//   而它与包里那份**同一条纪律**：`byStep` 只记**发生过的**步。

function writeRunLedger(run: RunIdentity, calls: readonly LedgerCall[], wallClockMs: number): void {
  const doc: RunLedger = {
    format: RUN_LEDGER_FORMAT,
    gameId: run.gameId,
    runVersion: run.version,
    createdAt: new Date().toISOString(),
    run: { wallClockMs, byStep: summarizeCalls(calls) },
    calls: [...calls],
  };
  fs.writeFileSync(path.join(run.dir, RUN_ARTIFACT.ledger), jstr(doc));
}

/** 读回 run 里已有的那几笔（构建段要把它们与本次构建的并起来）。⚠️ 读不回来 ⇒ 当成空（第一次构建）。 */
function readRunLedger(runDir: string): LedgerCall[] {
  const p = path.join(runDir, RUN_ARTIFACT.ledger);
  if (!fs.existsSync(p)) return [];
  try {
    const doc = JSON.parse(fs.readFileSync(p, "utf8")) as Partial<RunLedger>;
    return Array.isArray(doc.calls) ? doc.calls : [];
  } catch {
    return [];
  }
}

/**
 * **把一笔「事后诊断」的花费补记进这一次运行的账** —— [票 78](../../../.scratch/game-maker-v2/issues/78-reviewpack-wiring.md)
 * 的 `game-maker review` 那一支用它（人裁 Q2 = 乙：「**事后必须记账**」）。
 *
 * ⚠️⚠️ **为什么是 run 级那一份，而不是包内那一份** —— 两处各自的理由都是硬的：
 *   · **口径**：`contracts/src/run-ledger.ts` 的文件头逐字写着它回答的是
 *     「**这一次运行总共花了什么**」，而抽查这一发正是「这一次运行」花掉的；
 *     包内那份回答的是「**这个包花了什么**」，是一份**收据**。
 *   · **包内那份根本写不得**：它**进了 `manifest.files[]`**（`walk(packDir)` 穷举），
 *     而 `verify` 逐条比 `sum !== f.checksum` ⇒ **追加一行会让那个包 `verify` 不过**
 *     （票 78 量到：13e 那个包的 `files[]` 59 条里就有 `ledger.json · checksum sha256:1b897…`）。
 * ⇒ 这也**没有**去统一两份账的口径（人裁逐字：「**不在本轮擅自统一两份账的口径**」）——
 *   只是**往口径本来就对的那一份追加**，两份账各自照旧。
 *
 * ⚠️ **`createdAt` 与 `run.wallClockMs` 一律沿用原值**：它们描述的是**那次运行**，不是这一次追加。
 *   重算它们等于把「人等了多久」改写成「追加发生在什么时候」—— 那是另一件事。
 * ⚠️ **没有 run 级账就抛**，不凭空造一份：`run/v<N>/ledger.json` 是 `runUnderstanding` 定稿时
 *   （`create-game.ts:314`）写下的 ⇒ **它不在，就说明这一次运行根本没定稿**
 *   （现场还叫 `.failed-*`），而那种情况下「往这一次运行的账上记」没有落脚点。
 *   ⚠️ 这里**不许静默降级** —— 人裁逐字：「**不把「不阻断」误读成「可以不记账」**」。
 */
export function recordRunSpend(runDir: string, calls: readonly LedgerCall[]): void {
  if (calls.length === 0) return;
  const p = path.join(runDir, RUN_ARTIFACT.ledger);
  if (!fs.existsSync(p))
    throw new Error(
      `记账失败：这一次运行还没有 \`run/v<N>/ledger.json\`（${p}）。\n` +
      "⚠️ 那份账是运行**定稿**时写下的 —— 它不在，说明这一次运行根本没定稿（现场还叫 `.failed-*`）。\n" +
      "   ⇒ 「把这一发记进这一次运行的账」没有落脚点；**别把这句话读成「那就别记了」**（票 78 的人裁逐字：\n" +
      "   「不把「不阻断」误读成「可以不记账」」）。",
    );
  let doc: Partial<RunLedger> = {};
  try { doc = JSON.parse(fs.readFileSync(p, "utf8")) as Partial<RunLedger>; } catch { doc = {}; }
  const merged = [...(Array.isArray(doc.calls) ? doc.calls : []), ...calls];
  const out: RunLedger = {
    format: RUN_LEDGER_FORMAT,
    gameId: doc.gameId ?? path.basename(path.dirname(path.dirname(runDir))),
    runVersion: doc.runVersion ?? parseRunVersion(runDir),
    createdAt: doc.createdAt ?? new Date().toISOString(),
    run: { wallClockMs: doc.run?.wallClockMs ?? 0, byStep: summarizeCalls(merged) },
    calls: merged,
  };
  fs.writeFileSync(p, jstr(out));
}
