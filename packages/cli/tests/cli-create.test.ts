// `create` / `build` 那两段（票 16）。
//
// ⚠️ 这一份钉的是**壳那一侧的全部业务**：`--intent` 的判别 · 检查点停/续 · 两条路的**产物等价** ·
//   以及那几条新 flag。链本身（世界/意图/设计/基因/清单/包/配置）由票 15 的测试盯着，
//   这里用**同一套假上游**把它串起来（见下面那条越层 import 的注释）。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { EXIT, encodePNG } from "@game-maker/assets";
import { run, type CliIo, type CliDeps } from "../src/cli.js";
const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

// ── 假上游 ──────────────────────────────────────────────────────────────────
// ⚠️ **骨架数据住在 `fixtures/upstream/canned.json`**（与 `pipeline/tests/upstream.ts` **同一份**）：
//   跨包的 TS import 过不了 `rootDir`（`tsc -p tsconfig.spec.json` 报 TS6059 —— 试过），
//   所以数据走**运行时读的 JSON**、逻辑各留一份。**会漂的那部分因此只有一处。**
const CANNED = JSON.parse(fs.readFileSync(path.join(ROOT, "fixtures/upstream/canned.json"), "utf8")) as Record<string, Record<string, unknown>>;


/** 假生图回应（v3 票 09）：动画 → N 个分离色块；背景/层 → 纯色；单物体 → 纯色底 + 一个块。 */

/**
 * **按提示词里要求的比例出图**（票 04：像素阈值要求「源图 → 目标」长宽比一致）。
 *
 * ⚠️ 这是**测试夹具**在模仿一个守规矩的上游；生产链不经过这里。
 *   - 母版：`画布是 W×H 像素`；
 *   - 单物体 / 动画：`交付管线会把它两方向独立缩放到 W×H 像素`（动画分解图画布是 N 倍宽）；
 *   - 背景层：`画布长宽比必须精确是 W : H`。
 *   解析不到 ⇒ 回落到原来的固定尺寸（旧夹具的行为不变）。
 */
function targetSizeOf(prompt: string, n: number): { w: number; h: number } | undefined {
  const master = /画布是 (\d+)×(\d+) 像素/.exec(prompt);
  if (master) return { w: Number(master[1]), h: Number(master[2]) };
  const scaled = /交付管线会把它两方向独立缩放到 (\d+)×(\d+) 像素/.exec(prompt);
  if (scaled) return { w: Number(scaled[1]) * Math.max(1, n), h: Number(scaled[2]) };
  const ratio = /画布长宽比必须精确是 (\d+) : (\d+)/.exec(prompt);
  if (ratio) return { w: Number(ratio[1]), h: Number(ratio[2]) };
  return undefined;
}

function imageReply(body: Record<string, any>): Response {
  const prompt = String(body?.input?.[0]?.text ?? body?.contents?.[0]?.parts?.[0]?.text ?? "");
  const n = Number(/横向排开 \*\*(\d+) 个\*\*/.exec(prompt)?.[1] ?? 0);
  const anim = n > 0;
  const isBg = !anim && /背景|这一层|层\b/.test(prompt);
  const target = targetSizeOf(prompt, n) ?? { w: anim ? Math.max(512, n * 128 + 64) : 480, h: anim || isBg ? 270 : 256 };
  const k = Math.max(1, Math.floor(512 / Math.max(target.w, target.h)));
  const w = target.w * k, h = target.h * k;
  const data = Buffer.alloc(w * h * 4);
  const fill = (x0: number, y0: number, x1: number, y1: number, c: [number, number, number]) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const s = (y * w + x) * 4; data[s] = c[0]; data[s + 1] = c[1]; data[s + 2] = c[2]; data[s + 3] = 255;
    }
  };
  fill(0, 0, w, h, isBg ? [90, 80, 70] : [255, 0, 255]);
  if (anim) {
    const slot = Math.floor(w / n);
    const bw = Math.max(1, Math.floor(slot * 0.5)), bh = Math.max(1, Math.floor(h * 0.6));
    const y0 = Math.floor(h * 0.2);
    for (let k = 0; k < n; k++) {
      const x0 = k * slot + Math.floor((slot - bw) / 2);
      fill(x0, y0, x0 + bw, y0 + bh, [220, 220, 220]);
    }
  } else if (!isBg) fill(Math.floor(w / 3), Math.floor(h / 4), Math.floor((2 * w) / 3), Math.floor((3 * h) / 4), [220, 220, 220]);
  const png64 = encodePNG({ width: w, height: h, data }).toString("base64");
  const reply = body["response_format"] !== undefined
    ? { steps: [{ type: "model_output", content: [{ type: "image", mime_type: "image/png", data: png64 }] }] }
    : { candidates: [{ content: { parts: [{ inlineData: { mimeType: "image/png", data: png64 } }] } }] };
  return { ok: true, status: 200, json: async () => reply, text: async () => "" } as unknown as Response;
}

/**
 * 一份**带生图资源**的清单（票 40 的检查点用例）—— 在骨架那 4 条 drawlist 之上再添四类。
 *
 * ⚠️ v3 票 09 后，模型清单里的 **bg-dusk / p-body** 也会被 resolver 覆盖为 image。
 *   ⇒ 最终 image 调用 = p-body 3 路 + bg-dusk 1 + scavenger 3 路 + bg-waste 3 层 + crate 1 + 母版 2 = **13 次**。
 *   ⚠️ `import` 源不再出现在 create 链夹具里（第一轮 Q4：create 链不提供 existingAssets）。
 */
function imageHeavyRecipe(): Record<string, unknown> {
  const base = structuredClone(CANNED["recipe"]!) as { assets: unknown[] };
  const C = { styleId: "halt-dusk", required: true };
  return {
    ...base,
    assets: [
      ...base.assets,
      { spec: { kind: "animation", id: "scavenger", role: "拾荒者", description: "废土拾荒者", ...C, anchor: { x: 0.5, y: 1 }, size: { w: 32, h: 48 },
        animations: [{ name: "idle", frames: 4 }, { name: "run", frames: 4 }, { name: "jump", frames: 6 }] },
        source: { kind: "image" } },
      { spec: { kind: "background", id: "bg-waste", role: "废土远景", description: "三层视差", ...C, anchor: { x: 0, y: 1 }, size: { w: 480, h: 270 },
        layers: [{ name: "sky", parallax: 0 }, { name: "dunes", parallax: 0.4, tileable: { x: true, y: false } }, { name: "rocks", parallax: 0.9, tileable: { x: true, y: false } }] },
        source: { kind: "image" } },
      { spec: { kind: "sprite", id: "crate", role: "木箱", description: "可推的箱子", ...C, anchor: { x: 0.5, y: 1 }, size: { w: 16, h: 16 } },
        source: { kind: "image" } },
    ],
    authoring: [
      { id: "m-scavenger", role: "母版", description: "拾荒者的母版", source: { kind: "image" }, characterId: "p-scavenger", size: { w: 32, h: 48 } },
      { id: "m-drone", role: "母版", description: "无人机的母版", source: { kind: "image" }, characterId: "e-drone", size: { w: 32, h: 32 } },
    ],
  };
}

/**
 * **同时在飞的 drawlist 请求数**（票 41 的 Q5 腿②）。
 *
 * ⚠️ 这是**观测**，不是形状：峰值**由这条假 `fetch` 自己数**，与「谁算的并发」无关 ——
 *   被测的是「那个对象真的走到了引擎、且真的没把 text 拖下来」，所以它当得起一条独立观测
 *   （反面就是 `concurrencyFromFlags` 自证的那种**假牙**，那条由 `cli.test.ts` 的纯函数单测钉）。
 * ⚠️ **只数 `body.tools === undefined` 那一支**：只有它走 `pack` 的**文本闸门**；
 *   理解层那五发是 `tool_choice` 调用，不受 `--concurrency` 管。
 */
function makeProbe() {
  let active = 0, peak = 0, total = 0;
  return {
    start: () => { active += 1; total += 1; if (active > peak) peak = active; },
    end: () => { active -= 1; },
    peak: () => peak,
    total: () => total,
  };
}

/** 一条假 `fetch`：理解层那五发按 `tool_choice.name` 回骨架；drawlist 那一支回一段 JSON 文本。 */
function fakeUpstream(over: {
  recipeId: string; recipe?: Record<string, unknown>; intent?: Record<string, unknown>; config?: Record<string, unknown>;
  /** ⚠️ **可选的**人为延迟（毫秒）：让并发的调用**真的重叠**，峰值才量得出来（票 41）。 */
  delayMs?: number; probe?: ReturnType<typeof makeProbe>;
}): typeof fetch {
  const TOOL: Record<string, unknown> = {
    emit_visual_world: CANNED["visualWorld"], emit_game_intent: over.intent ?? CANNED["intent"],
    emit_game_design: CANNED["design"], emit_character_dna: CANNED["characterDna"],
    // ⚠️ 可覆盖：票 20 那条「判据真响了」的用例要一份**够不到终点**的配置（其余字段照旧）
    emit_game_config: over.config ?? CANNED["gameConfig"],
  };
  const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body, text: async () => JSON.stringify(body) }) as Response;
  return (async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    if (body["response_format"] !== undefined || body["generationConfig"] !== undefined) return imageReply(body);
    if (body["tools"] !== undefined) {
      const name = (body["tool_choice"] as { name: string }).name;
      const input = name === "emit_asset_recipe" ? { ...(over.recipe ?? CANNED["recipe"]), id: over.recipeId } : TOOL[name];
      return json({ content: [{ type: "tool_use", name, input }], stop_reason: "tool_use", model: "deepseek-flash", usage: { input_tokens: 1200, output_tokens: 900 } });
    }
    // ⚠️ **drawlist 那一支**（票 41 的 Q5 腿②：文本闸门的峰值在这一层看得见）
    over.probe?.start();
    try {
      if (over.delayMs !== undefined) await new Promise((r) => setTimeout(r, over.delayMs));
      const content = (body["messages"] as { content: unknown }[])[0]!.content;
      const text = typeof content === "string" ? content : "";
      const n = Math.max(1, (text.match(/第 \d+ 帧：/g) ?? []).length);
      // ⚠️ 画满整帧（站点那一族有「最远那层必须画满」，票 50）
      return json({ content: [{ type: "text", text: JSON.stringify({ frames: Array.from({ length: n }, () => ({ ops: [{ op: "rect", x: 0, y: 0, w: 4096, h: 4096, fill: "palette:0" }] })) }) }], model: "deepseek-flash" });
    } finally { over.probe?.end(); }
  }) as unknown as typeof fetch;
}

/** 一张真的小 PNG（参考图那一格要能解码）。 */
function tinyPng(w = 8, h = 8): Buffer {
  // ⚠️ 票 04 之后参考图会被**确定性提色**：纯色图只能提出 1 色，而 canned 的 DNA/配方
  //   引用了 palette:0/1 ⇒ 会撞「越界」。四象限四色仍是很小的图，只用于跑通链路。
  const data = Buffer.alloc(w * h * 4);
  const colors = [[255, 0, 255], [0, 255, 0], [0, 0, 255], [255, 255, 0]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y * w + x) * 4, c = colors[(y < h / 2 ? 0 : 2) + (x < w / 2 ? 0 : 1)]!;
    data[s] = c[0]!; data[s + 1] = c[1]!; data[s + 2] = c[2]!; data[s + 3] = 255;
  }
  return encodePNG({ width: w, height: h, data });
}
const dirs: string[] = [];
afterAll(() => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });

const capture = (): CliIo & { lines: string[]; errors: string[] } => {
  const lines: string[] = [], errors: string[] = [];
  return { lines, errors, out: (s) => lines.push(s), err: (s) => errors.push(s) };
};

/**
 * 一次 `create` 的完整环境。
 *
 * ⚠️ `cwd` 用**仓库根**：站点那一步要外壳 bundle（`packages/demo/dist/shell.js`），
 *   而 `defaultShellPath(cwd)` 按 cwd 找它 —— 与 `site` 命令同款（真实用户从仓库根跑，
 *   或者用 `--shell` 指过去）。⇒ 几张输入路径都写绝对的。
 */
function stage(over: {
  config?: Record<string, unknown>; recipe?: Record<string, unknown>;
  /** 票 41 的观测口：**要峰值的那一条才开延迟**（其余用例一个字不变）。 */
  delayMs?: number; probe?: ReturnType<typeof makeProbe>;
} = {}) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "gm-cli-create-"));
  dirs.push(cwd);
  const style = path.join(cwd, "style.png");
  const intent = path.join(cwd, "需求.md");
  fs.writeFileSync(style, tinyPng());
  fs.writeFileSync(intent, "做一个废土横版寻宝游戏\n第二行\n");
  const deps: CliDeps = {
    fetchImpl: fakeUpstream({ recipeId: "wasteland", ...over }),
    env: {
      ANTHROPIC_BASE_URL: "http://up.test", ANTHROPIC_AUTH_TOKEN: "k",
      GAME_MAKER_IMAGE_PROTOCOL: "gemini",
      GAME_MAKER_IMAGE_BASE_URL: "http://up.test",
      GAME_MAKER_IMAGE_API_KEY: "k",
    },
    cwd: ROOT,
  };
  return { cwd, outRoot: path.join(cwd, "out"), deps, style, intent };
}
const runC = async (argv: string[], deps: CliDeps) => {
  const io = capture();
  return { code: await run(argv, io, deps), io, text: () => io.lines.join("") + io.errors.join("") };
};
const jsonOf = (io: { lines: string[] }) =>
  JSON.parse(io.lines.join("")) as { summary?: string[]; data?: Record<string, unknown>; artifacts?: { path: string; kind: string }[]; error?: string };
const create = (s: ReturnType<typeof stage>, extra: string[] = []) =>
  ["create", "--style", s.style, "--intent", s.intent, "--out", s.outRoot, ...extra];
const jread = (p: string) => JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, unknown>;

describe("§`--intent` 收两种东西（票 16 的 Q3；票 09 定的方向）", () => {
  it("裸文本 ⇒ 原样进 `intent.md`（**逐字节**，含换行与行尾空格）", async () => {
    const s = stage();
    const text = "做一个废土横版寻宝游戏\n第二行带着空格  \n";
    const r = await runC(["create", "--style", s.style, "--intent", text, "--out", s.outRoot], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(fs.readFileSync(path.join(s.outRoot, "wasteland", "run", "v1", "intent.md"), "utf8")).toBe(text);
  });

  it("`.md` 路径存在 ⇒ **读那个文件**（逐字节）", async () => {
    const s = stage();
    const r = await runC(create(s), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(fs.readFileSync(path.join(s.outRoot, "wasteland", "run", "v1", "intent.md"), "utf8"))
      .toBe("做一个废土横版寻宝游戏\n第二行\n");
  });

  it("⚠️ 像路径而**文件不存在** ⇒ 参数错（2），而不是把它当需求喂给模型", async () => {
    const s = stage();
    const r = await runC(["create", "--style", s.style, "--intent", path.join(s.cwd, "没这个文件.md"), "--out", s.outRoot], s.deps);
    expect(r.code).toBe(EXIT.usage);
    expect(r.text()).toMatch(/看起来是一个路径/);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland"))).toBe(false);   // 一个字节都没落
  });

  it("⚠️ 含路径分隔符的**文本**也当路径（判别是一条死线，不猜）", async () => {
    const s = stage();
    expect((await runC(["create", "--style", s.style, "--intent", "横版/寻宝", "--out", s.outRoot], s.deps)).code).toBe(EXIT.usage);
  });
});

describe("§检查点：不带 `--yes` 就停在清单处（票 16 的 Q1/Q2/Q8）", () => {
  it("退出码 **0**（这一步是成功的），而 `status` 说得出「还等着你」", async () => {
    const s = stage();
    const r = await runC(create(s, ["--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const d = jsonOf(r.io).data!;
    expect(d["status"]).toBe("awaiting");
    expect(d["imageCalls"]).toBe(5);                 // resolver 后 bg-dusk 1 + p-body 3 + 母版 1（票 09 · 票 03）
    expect(d["imageCallBreakdown"]).toEqual({ animation: 3, single: 1, background: 0, master: 1 });
    expect(String(d["runDir"])).toBe("wasteland/run/v1");
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "pack"))).toBe(false);   // 停住了
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "site"))).toBe(false);
  });

  it("人看的输出里：清单摘要 · 生图条数 · 下一步那条命令", async () => {
    const s = stage();
    const t = (await runC(create(s), s.deps)).text();
    expect(t).toMatch(/清单：\d+ 个资源/);
    expect(t).toMatch(/没有生图调用|预计 \d+ 次生图调用/);
    expect(t).toMatch(/game-maker build wasteland\/run\/v1/);
  });

  // ⚠️⚠️ **本票（40）的主判据**：检查点报的必须是**生图调用次数**，不是 image 源**资产**数。
  //   期望值**写死在这里**（不由 `imageCallsOf` 推出来 —— 那会变成同一份实现自证）。
  //   「它真被 `pack` 用上了」那半边由 `assets/tests/recipes-sweep.test.ts` 的 `told` 兜着。
  it("⚠️⚠️ **报的是 resolver 后的调用次数**：**13 次**（动画 6 · 单帧 2 · 背景层 3 · 母版 2）", async () => {
    const s = stage({ recipe: imageHeavyRecipe() });
    const r = await runC(create(s, ["--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const d = jsonOf(r.io).data!;
    expect(d["assetCount"]).toBe(9);                 // 6 条骨架（含 e-drone / r-scrap）+ 3 条新加的（import 已移出 create 夹具）
    expect(d["imageCalls"]).toBe(13);                // ⚠️ resolver 后：p-body 3 + bg-dusk 1 + scavenger 3 + bg-waste 3 + crate 1 + 母版 2
    expect(d["imageCallBreakdown"]).toEqual({ animation: 6, single: 2, background: 3, master: 2 });
    // ⚠️ 旧字段**真的走了**（留着它 = 同一份 `data` 里两个「都在说生图数量」的字段）
    expect(d["imageAssetCount"]).toBeUndefined();
    // 人看的那一行：分类 + 那句「这是上限」
    expect(r.text()).toMatch(/\*\*预计 13 次生图调用\*\*（动画 6 次 · 单帧 2 次 · 背景层 3 层 · 母版 2 张）/);
    expect(r.text()).toMatch(/清单完整派发时的上限/);
  });

  it("⚠️ **`ambiguity` 逐条打出来**（票 03 把那个字段的存亡押在这一票上）——`--yes` 时也打", async () => {
    const s = stage();
    // 一份**带 `ambiguity`** 的意图（骨架数据在 `fixtures/upstream/canned.json` 里）
    const fetchImpl = fakeUpstream({
      recipeId: "wasteland",
      intent: { ...CANNED["intent"], ambiguity: ["camera：需求没提，暂按横版默认"] },
    });

    // ① 停在检查点时打
    const stopped = await runC(create(s), { ...s.deps, fetchImpl });
    expect(stopped.text()).toMatch(/用户没说清的地方[\s\S]*camera：需求没提/);
    // ② `--yes` 跳过检查点**也打**（那两条之一）
    const s2 = stage();
    const yes = await runC(create(s2, ["--yes"]), { ...s2.deps, fetchImpl });
    expect(yes.code).toBe(EXIT.ok);
    expect(yes.text()).toMatch(/用户没说清的地方[\s\S]*camera：需求没提/);
  });
});

describe("§`--yes`：一路跑到站点（票 16 的 Q6），三条产物**同一个 N**", () => {
  it("run / pack / site 都是 v1，且 `status = complete`", async () => {
    const s = stage();
    const r = await runC(create(s, ["--yes", "--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const d = jsonOf(r.io).data!;
    expect(d["status"]).toBe("complete");
    expect(d["imageCalls"]).toBe(5);              // resume 后 resolver 的最终路线 + 母版兜底（票 09 · 票 03）
    expect(d["runVersion"]).toBe(1);
    expect(d["packVersion"]).toBe(1);
    expect(String(d["siteDir"])).toBe("wasteland/site/v1");    // ⚠️ 父指定的那个 N
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "pack", "v1", "manifest.json"))).toBe(true);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "site", "v1", "index.html"))).toBe(true);
  });

  it("⚠️ 而站点的 N 是**父给的**、不是它自己数的：先摆一个 `site/v9`，产物仍然落在 `site/v1`", async () => {
    const s = stage();
    // 先占一个**更高的**版本号：父指定 ⇒ 仍然是 v1（run 是 v1）；站点自己数 ⇒ 会跳到 v10
    fs.mkdirSync(path.join(s.outRoot, "wasteland", "site", "v9"), { recursive: true });
    fs.writeFileSync(path.join(s.outRoot, "wasteland", "site", "v9", "占位.txt"), "x");
    const r = await runC(create(s, ["--yes", "--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(String(jsonOf(r.io).data!["siteDir"])).toBe("wasteland/site/v1");
  });
});

describe("§⚠️ **两条路的产物等价**（票 16 的 Q9*）", () => {
  it("`create --yes` 与「`create` 停住 → 人看 → `build`」：同一批相对路径 + 同一份字节", async () => {
    // ⚠️ 包清单里有 `createdAt`（从 `SOURCE_DATE_EPOCH` 或**当前秒**推）⇒ 把时钟钉死，
    //   否则「字节等价」这条判据会栽在时间戳上（那不是它要测的东西）。
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-10-08T00:00:00Z"));
    const a = stage();
    const ra = await runC(create(a, ["--yes", "--json"]), a.deps);
    expect(ra.code).toBe(EXIT.ok);
    const ja = jsonOf(ra.io).data!;

    const b = stage();
    const rb1 = await runC(create(b, ["--json"]), b.deps);
    expect(rb1.code).toBe(EXIT.ok);
    const runDir = String(jsonOf(rb1.io).data!["runDir"]);
    const rb2 = await runC(["build", path.join(b.outRoot, runDir), "--out", b.outRoot, "--json"], b.deps);
    expect(rb2.code).toBe(EXIT.ok);
    const jb = jsonOf(rb2.io).data!;

    for (const k of ["runDir", "packDir", "config", "siteDir", "entry", "runVersion", "packVersion"])
      expect(jb[k], `两段式的 ${k}`).toEqual(ja[k]);

    const rd = (root: string, rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
    expect(rd(b.outRoot, String(jb["packDir"]) + "/manifest.json"))
      .toBe(rd(a.outRoot, String(ja["packDir"]) + "/manifest.json"));
    expect(rd(b.outRoot, String(jb["config"]))).toBe(rd(a.outRoot, String(ja["config"])));
    vi.useRealTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("⚠️ 而 `build` 用的是**磁盘上那一份**清单：中间改了它，产物跟着变（票 15 的 invariant 3 在壳这一层）", async () => {
    const s = stage();
    expect((await runC(create(s), s.deps)).code).toBe(EXIT.ok);
    const recipePath = path.join(s.outRoot, "wasteland", "run", "v1", "asset-recipe.json");
    const doc = jread(recipePath) as { assets: unknown[] };
    // ⚠️ **加**一条（不是删）：删掉 `ui-hud` / `ui-pip` 会让配置编译器解不到引用 —— 那**是对的**行为，
    //   而这一条要测的是「壳有没有把**磁盘上那一份**交给构建段」。
    fs.writeFileSync(recipePath, JSON.stringify({
      ...doc,
      assets: [...doc.assets, { spec: { kind: "sprite", id: "crate-added", role: "人手加的箱子", description: "人手加的", styleId: "halt-dusk", anchor: { x: 0.5, y: 1 }, size: { w: 16, h: 16 }, required: true }, source: { kind: "drawlist" } }],
    }, null, 2) + "\n");
    const r = await runC(["build", path.join(s.outRoot, "wasteland", "run", "v1"), "--out", s.outRoot], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const manifest = jread(path.join(s.outRoot, "wasteland", "pack", "v1", "manifest.json")) as { assets: { id: string }[] };
    expect(manifest.assets.map((a) => a.id)).toContain("crate-added");
  });
});

describe("§QA 进壳：裁决 · 报告路径 · 失败详情（票 20 的 Q5）", () => {
  /** 一份**够不到终点**的配置：拾取物摆到跳不到的高处（世界是平的、跳跃顶点只有 40.5px）。
   *  ⚠️ **B-02 之后**它不再走到 QA：`reachability` 进了 `deterministic`，编译 / 汇合点就硬拒
   *  （失败阶段前移，退出码仍是 4）。 */
  function unreachable(): Record<string, unknown> {
    const config = structuredClone(CANNED["gameConfig"]!) as { entities: { id: string; at: { x: number; y: number } }[] };
    config.entities.find((e) => e.id === "e-pickup-1")!.at = { x: 120, y: 60 };
    return config as unknown as Record<string, unknown>;
  }

  it("跑通的那一路：`data` 里有裁决与报告路径、`artifacts` 里指得到它、人看的那一行说得清", async () => {
    const s = stage();
    const r = await runC(create(s, ["--yes", "--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const out = jsonOf(r.io);
    expect(out.data!["qaVerdict"]).toBe("pass");            // ⚠️ P0-02a 起六条都真跑；旧断言钉的是 `incomplete`
    expect(String(out.data!["qaReport"])).toBe("wasteland/run/v1/qa-report.json");
    expect(out.artifacts!.some((a) => a.kind === "qa-report")).toBe(true);

    // ⚠️ 那一行要把「跑了的那几条怎么样」与「哪条没跑」**分开说**——七条都跑满时后半句**不出现**。
    //   ⚠️ 票 07 起几何漂移（VDS 占位 16×16 vs 真实资产尺寸）是 **warning** ⇒ 摘要走「没有一条 error，但有 N 条警告」那支。
    expect(r.text()).toMatch(/QA：没有一条 error/);
    expect(r.text()).toMatch(/7\/7 条由 QA 跑过（裁决 pass）/);
    expect(r.text()).not.toMatch(/没跑的：/);
    // ⚠️ 「这一版还没有 QA 实现 —— 票 17-20」**从票 17 起就是假话**，已经删了
    expect(r.text()).not.toMatch(/还没有 QA 实现/);

    // v3 终端摘要：默认出现、来自结构化数据、在站点行之前
    const text = r.text();
    expect(text).toMatch(/资源观察摘要（不评分 · 不阻断）：/);
    expect(text).toMatch(/6 个资源/);
    expect(text).toMatch(/色板外像素 0 个（0\.00%）/);
    expect(text).toMatch(/背景层 1 帧 · 最低覆盖 100\.0%（bg-dusk）/);
    expect(text).toMatch(/全文：wasteland\/run\/v1\/qa-report\.json · game-maker inspect wasteland\/pack\/v1/);
    expect(text.indexOf("站点：")).toBeGreaterThan(text.indexOf("资源观察摘要"));

    // `--json` 的 summary 自然包含；`data` 不新增字段（Q6）
    expect(out.summary!.join("\n")).toMatch(/资源观察摘要/);
    expect(out.data!["inspectData"]).toBeUndefined();
  });

  it("`build` 那一路也默认展示摘要：站点路径仍在摘要之后", async () => {
    const s = stage();
    const first = await runC(create(s, ["--json"]), s.deps);
    expect(first.code, first.text()).toBe(EXIT.ok);
    const runDir = String(jsonOf(first.io).data!["runDir"]);
    const r = await runC(["build", path.join(s.outRoot, runDir), "--out", s.outRoot], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const text = r.text();
    expect(text).toMatch(/资源观察摘要（不评分 · 不阻断）：/);
    expect(text).toMatch(/背景层 1 帧 · 最低覆盖 100\.0%（bg-dusk）/);
    expect(text.indexOf("站点：")).toBeGreaterThan(text.indexOf("资源观察摘要"));
  });

  it("⚠️ 不可达 config ⇒ 退出码 **4**、**站点不产**，且在 `config` 步就被拒（QA 没到达 ⇒ 没有 qa-report）", async () => {
    const s = stage({ config: unreachable() });
    const r = await runC(create(s, ["--yes", "--json"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.invalid);           // 4 —— 沿用既有的「产物不合法」档，**不新增值**
    // ⚠️ 站点那一步**走不到**：判据说这一版不行，就不该产出一个能打开来玩的站点
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "site"))).toBe(false);
    // ⚠️ **B-02：失败阶段前移** —— QA 根本没跑，所以没有 qa-report（不是「报告丢了」）。
    //   报告先落盘、再阻断那条顺序仍由 `pipeline/tests/create-game.test.ts`（注入失败报告）钉着。
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "run", "v1", "qa-report.json"))).toBe(false);
    const err = jsonOf(r.io);
    expect(err.data).toBeUndefined();
    expect(String(err.error)).toMatch(/够不到/);
    expect(String(err.error)).toMatch(/确定性失败/);
    expect(String(err.error)).not.toMatch(/qa-report\.json/);
  });
});

describe("§退出码：理解层那两档（票 16 的 Q3(b)）", () => {
  it("⚠️ 「模型三发都没吐出一份过契约的文书」⇒ **4**（不是 1）—— 与 `plan`/`pack` 同档", async () => {
    const s = stage();
    // 一条「每次都不给工具入参」的假上游（票 27 记过的那一档：代理把入参丢了）
    const empty: typeof fetch = (async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: "tool_use", name: "emit_visual_world", input: {} }], stop_reason: "tool_use", model: "deepseek-flash" }), text: async () => "" }) as unknown as Response) as never;
    const r = await runC(create(s), { ...s.deps, fetchImpl: empty });
    expect(r.code).toBe(EXIT.invalid);          // 4，不是 1
    expect(r.text()).toMatch(/重采样/);
  });

  it("⚠️ **R12 的拒绝**也走 4（而文案说的是「做不出来」，不是「模型没干好」）", async () => {
    const s = stage();
    // 意图里多要一条外壳做不了的机制 ⇒ 设计层填不出来 ⇒ 拒绝
    const fetchImpl = fakeUpstream({
      recipeId: "wasteland",
      intent: { ...CANNED["intent"], mechanics: [{ id: "m-jump", name: "跳跃" }, { id: "m-nope", name: "分身术" }] },
    });
    const r = await runC(create(s), { ...s.deps, fetchImpl });
    expect(r.code).toBe(EXIT.invalid);
    expect(r.text()).toMatch(/m-nope|做不出来/);
  });
});

describe("§参数面：几条硬线（票 16 的 Q4/Q5）", () => {
  it("⚠️ `--style` 给两次 ⇒ 参数错（否则第一张被**静默**丢掉）", async () => {
    const s = stage();
    const r = await runC(["create", "--style", s.style, "--style", "b.png", "--intent", s.intent, "--out", s.outRoot], s.deps);
    expect(r.code).toBe(EXIT.usage);
    expect(r.text()).toMatch(/给了两次/);
    expect(r.text()).toMatch(/票 26/);
  });

  it("缺 `--style` / 缺 `--intent` / `build` 缺那个 run 目录 ⇒ 都是参数错（2）", async () => {
    const s = stage();
    expect((await runC(create(s, []).slice(0, 2), s.deps)).code).toBe(EXIT.usage);
    expect((await runC(create(s, []).slice(0, 4), s.deps)).code).toBe(EXIT.usage);
    expect((await runC(["build"], s.deps)).code).toBe(EXIT.usage);
  });

  it("`pack --version` 不是整数 ⇒ 参数错（那个 flag 是「父指定」的手动口）", async () => {
    const s = stage();
    const r = await runC(["pack", "--recipe", ROOT + "fixtures/recipes/shift-change.json", "--version", "abc", "--out", s.outRoot], s.deps);
    expect(r.code).toBe(EXIT.usage);
    expect(r.text()).toMatch(/--version 必须是/);
  });

  it("⚠️ `pack --version 7` ⇒ 落在 `pack/v7`（**给了就不自算** —— 票 15 的 Q16/Q17）", async () => {
    const s = stage();
    // 用一次 create 落下来的那份清单（它旁边就带着 stylespec.json）—— 别拿 `fixtures/` 里那份：
    // 它的 `styleRef` 指向 `authoring/stylespec.json`，而那个文件不在 `fixtures/recipes/` 里。
    expect((await runC(create(s), s.deps)).code).toBe(EXIT.ok);
    const recipe = path.join(s.outRoot, "wasteland", "run", "v1", "asset-recipe.json");
    const r = await runC(["pack", "--recipe", recipe, "--version", "7", "--out", s.outRoot], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "pack", "v7", "manifest.json"))).toBe(true);
  });

  it("`--help` 里看得到这两条新命令（且 `--help` 本身是成功）", async () => {
    const s = stage();
    const r = await runC(["--help"], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(r.text()).toMatch(/game-maker create --style/);
    expect(r.text()).toMatch(/game-maker build/);
  });
});

// ⚠️⚠️ **票 41 的主判据（Q5 腿②）**：并发 flag **真的走到了引擎** —— 而且「只设 image」的那一半
//   **真的没把 text 拖下来**。期望值由**假上游自己数的峰值**给，不由 `concurrencyFromFlags` 推。
//   形状那一半（返回值里没有 `text` 键）住在 `cli.test.ts` 的纯函数单测里 —— 两层各钉一头。
describe("§并发 flag 走到了引擎（票 41 —— 假上游数「同时在飞的请求」）", () => {
  // 夹具那 5 个资源里，bg-dusk / p-body 被 resolver 覆盖成 image，剩 3 个 drawlist
  // （ui-hud / ui-pip / e-drone / r-scrap）。它们**没有依赖边**，且在 `Promise.allSettled(recipe.assets.map(...))` 里
  // **同步提交** ⇒ 默认闸门（文本 4）下四个同时在场，峰值**恰好 4**。
  it("⚠️ 只给 `--concurrency-image 2` ⇒ **文本峰值仍是 4**（image 那一半没把 text 拖下去）", async () => {
    const probe = makeProbe();
    const s = stage({ delayMs: 12, probe });
    const r = await runC(create(s, ["--yes", "--concurrency-image", "2"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(probe.total()).toBe(4);   // 只剩 4 个 drawlist（bg/p-body 已被 resolver 覆盖为 image）
    expect(probe.peak()).toBe(4);    // 4 个 drawlist 都并发（默认文本闸门 4）
  });

  it("⚠️ 而 `--concurrency 2` ⇒ 峰值 **2**（同一个数两边都用 —— 原义一个字没变）", async () => {
    const probe = makeProbe();
    const s = stage({ delayMs: 12, probe });
    const r = await runC(create(s, ["--yes", "--concurrency", "2"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(probe.total()).toBe(4);
    expect(probe.peak()).toBe(2);
  });

  it("⚠️ 两个都给 ⇒ **具体的那个赢**：文本走 `--concurrency 3`（峰值 3），image 那一半不掺和", async () => {
    const probe = makeProbe();
    const s = stage({ delayMs: 12, probe });
    const r = await runC(create(s, ["--yes", "--concurrency", "3", "--concurrency-image", "2"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(probe.peak()).toBe(3);
  });

  it("参数面：`--concurrency-image 0` ⇒ 参数错（2），且文案点名**给的那个 flag**", async () => {
    const s = stage();
    const r = await runC(create(s, ["--yes", "--concurrency-image", "0"]), s.deps);
    expect(r.code).toBe(EXIT.usage);
    expect(r.text()).toMatch(/--concurrency-image 必须是 ≥1 的整数/);
  });

  // ⚠️ **第二条路**（票 41 的 Q3：`create --yes` 与 `build` **两条都接**）——
  //   两条路各有一个调用点，只测一条的话，另一个调用点被人删掉时不会有任何东西红。
  it("⚠️ `build` 那条路照样接（两段式的第二段）：`--concurrency 2` ⇒ 峰值 2", async () => {
    const probe = makeProbe();
    const s = stage({ delayMs: 12, probe });
    // ⚠️ 第一段停在清单处 ⇒ **一次 drawlist 调用都不发**（那 4 发全在第二段），探头因此干净
    expect((await runC(create(s, ["--json"]), s.deps)).code).toBe(EXIT.ok);
    expect(probe.total()).toBe(0);
    const runDir = path.join(s.outRoot, "wasteland", "run", "v1");
    const r = await runC(["build", runDir, "--out", s.outRoot, "--concurrency", "2"], s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(probe.total()).toBe(4);
    expect(probe.peak()).toBe(2);
  });
});

// ⚠️ 票 41 的 Q4：**`pack` 那条独立命令也接同一个解析** —— 以前它自己内联了一份，
//   连报错文案都是从别处复制的。⚠️ 这里**量不到 image 那一半**（夹具没有生图资源，而 `CliDeps`
//   没有 `generateImage` 的注入口 —— 票 40 已经记过这一条），所以这两条钉的是
//   「**同一个 flag 在同一个壳里到处一个意思**」：报错点它的名、文本那一半照旧不被动。
describe("§`pack` 也走同一个解析（票 41 的 Q4）", () => {
  const packOf = (s: ReturnType<typeof stage>, recipe: string, extra: string[]) =>
    ["pack", "--recipe", recipe, "--out", s.outRoot, ...extra];

  it("⚠️ 参数错点名 `--concurrency-image`（以前这一支连这个 flag 都不认识，会**静默忽略**）", async () => {
    const s = stage();
    expect((await runC(create(s), s.deps)).code).toBe(EXIT.ok);
    const recipe = path.join(s.outRoot, "wasteland", "run", "v1", "asset-recipe.json");
    const r = await runC(packOf(s, recipe, ["--concurrency-image", "0"]), s.deps);
    expect(r.code).toBe(EXIT.usage);
    expect(r.text()).toMatch(/--concurrency-image 必须是 ≥1 的整数/);
  });

  it("只设 image 时**文本那一半不被拖下来**：四个 drawlist 同时在场（默认闸门 4）", async () => {
    const probe = makeProbe();
    const s = stage({ delayMs: 12, probe });
    expect((await runC(create(s), s.deps)).code).toBe(EXIT.ok);
    expect(probe.total()).toBe(0);          // 第一段停在清单处，一发都没发
    const recipe = path.join(s.outRoot, "wasteland", "run", "v1", "asset-recipe.json");
    const r = await runC(packOf(s, recipe, ["--concurrency-image", "2"]), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    expect(probe.total()).toBe(4);
    expect(probe.peak()).toBe(4);           // 4 个 drawlist，默认文本闸门 4 ⇒ 全都在场
  });
});

// ── v3 票 09：plan 的三档退出码（usage 2 / invalid 4 / upstream 3）────────────
describe("§v3 09 · plan 退出码与 sidecar", () => {
  const planStage = () => {
    const s = stage();
    const design = path.join(s.cwd, "design.json");
    const world = path.join(s.cwd, "world.json");
    fs.writeFileSync(design, JSON.stringify(CANNED["design"]));
    fs.writeFileSync(world, JSON.stringify({ ...CANNED["visualWorld"]!, styleReferences: [{ path: "style.png" }] }));
    const argv = (out: string) => ["plan", "--design", design, "--visual-world", world, "--out", out, "--json"];
    return { s, argv };
  };

  it("阳性：plan 成功（0），artifacts 里有 sidecar", async () => {
    const { s, argv } = planStage();
    const r = await runC(argv(s.outRoot), s.deps);
    expect(r.code, r.text()).toBe(EXIT.ok);
    const d = jsonOf(r.io);
    expect(d.artifacts?.some((a) => a.kind === "asset-plan")).toBe(true);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "recipes", "v1.plan.json"))).toBe(true);
  });

  it("能力缺失：无 image transport ⇒ usage(2)，不产 sidecar", async () => {
    const { s, argv } = planStage();
    const emptyCwd = fs.mkdtempSync(path.join(os.tmpdir(), "gm-no-image-"));
    const deps: CliDeps = { ...s.deps, cwd: emptyCwd, env: { ANTHROPIC_BASE_URL: "http://up.test", ANTHROPIC_AUTH_TOKEN: "k" } };
    const r = await runC(argv(s.outRoot), deps);
    expect(r.code).toBe(EXIT.usage);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "recipes", "v1.plan.json"))).toBe(false);
  });

  it("语义不合格：UI 候选 import（无 ref）⇒ invalid(4)", async () => {
    const { s, argv } = planStage();
    const bad = structuredClone(CANNED["recipe"]!) as { assets: any[] };
    bad.assets.find((a) => a.spec.id === "ui-pip")!.source = { kind: "import", ref: "x.png" };
    const deps: CliDeps = { ...s.deps, fetchImpl: fakeUpstream({ recipeId: "wasteland", recipe: bad }) };
    const r = await runC(argv(s.outRoot), deps);
    expect(r.code).toBe(EXIT.invalid);
    expect(fs.existsSync(path.join(s.outRoot, "wasteland", "recipes", "v1.plan.json"))).toBe(false);
  });

  it("上游失败：文本 500 ⇒ upstream(3)", async () => {
    const { s, argv } = planStage();
    const deps: CliDeps = { ...s.deps, fetchImpl: (async () => new Response("boom", { status: 500 })) as unknown as typeof fetch };
    const r = await runC(argv(s.outRoot), deps);
    expect(r.code).toBe(EXIT.upstream);
  });
});

describe('玩法分析命令', () => {
  it('分析截图并保存待确认记录与调用账', async () => {
    const s=stage();
    const list=path.join(s.cwd,'gameplay-images.json');
    fs.writeFileSync(list,JSON.stringify([{id:'ref',path:s.style,purpose:'gameplay',kind:'screenshot'}]));
    const fake=(async (_url:unknown,init:RequestInit)=>{
      const body=JSON.parse(String(init.body));
      expect(body.tool_choice.name).toBe('emit_reference_gameplay');
      const input={observations:[{id:'road',imageId:'ref',description:'道路',evidence:'画面中'}],hypotheses:[{id:'guard',description:'守住道路',observationIds:['road'],uncertainty:'操作未显示'}],questions:[]};
      return {ok:true,json:async()=>({content:[{type:'tool_use',name:'emit_reference_gameplay',input}],stop_reason:'tool_use'})} as Response;
    }) as typeof fetch;
    const result=await runC(['analyze-gameplay','--gameplay-images',list,'--intent','参考玩法','--out',s.outRoot],{...s.deps,fetchImpl:fake});
    expect(result.code,result.text()).toBe(0);
    const record=jread(path.join(s.outRoot,'reference-gameplay/v1/reference-gameplay.json')) as {hypotheses:{status:string;basisHash:string}[]};
    expect(record.hypotheses[0]?.status).toBe('pending');
    expect(record.hypotheses[0]?.basisHash).toMatch(/^sha256:/);
    expect(fs.existsSync(path.join(s.outRoot,'reference-gameplay/v1/ledger.json'))).toBe(true);
  });
});
