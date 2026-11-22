# 现有能力与兼容性核查

核查日期：2026-11-20。范围是静态代码、契约、夹具和测试清单；未运行测试、浏览器、生图服务或玩家通关。下列“已有”是源码能力，不是本次运行通过的证明；扩展位置是供后续决策评估的候选，不是变更授权。

| 范围 | 已有能力及证据 | 缺口与候选位置 | 消费者与兼容影响 |
| --- | --- | --- | --- |
| 契约与关卡 | [塔防契约](../../packages/contracts/src/td-config.ts) 的 `td-config/v1` 与 [横版契约](../../packages/contracts/src/game-config.ts) 的 `game-config/v1` 是平级格式；前者为严格对象、封闭攻击与索敌枚举。 | 新语义需具体建模与校验；多关选择、重试和切换的完整运行流程尚未证明。候选为契约、装配和各自 scene。 | 严格 schema 扩字段或改语义会影响旧配置与消费者；需确定版本、迁移或兼容机制，不能原地假设兼容。 |
| 空间和放置 | 塔防 world 使用 path 与预定义 slots（[world](../../packages/demo/src/td/world.ts)）；[模拟](../../packages/demo/src/td/sim.ts) 检查占用与资金并扣费；[scene](../../packages/demo/src/shell/td/scene.ts) 从实际 slot 派发操作。横版以 terrain 和实体盒注册碰撞（[scene](../../packages/demo/src/shell/scene.ts)）。 | 无已证实的通用地块属性/占用服务或结构化失败原因；模拟 build 分支未检查传入 slotId 是否存在，位置回退为原点。应评估输入校验、空间查询与玩法经济分层。 | 塔防是现有消费者；横版碰撞可作为空间接口候选消费者，但不能仅凭两个盒子就宣称已复用。修正非法输入与保持正常旧配置行为均需验证。 |
| 索敌与朝向 | `first` 按路径进度、`strongest` 按当前生命；单体与范围攻击由塔防模拟处理（[契约](../../packages/contracts/src/td-config.ts)、[模拟](../../packages/demo/src/td/sim.ts)）。 | 未见通用过滤/排序契约、持久目标与朝向联动；现有规则与路径进度耦合。候选为可配置查询与玩法适配，需定义平局和失效。 | 现有塔防是消费者；横版是否有合理目标查询场景待评估，不能强制改造。保持原排序及平局行为。 |
| 弹体、命中与效果 | 契约明确开火立即结算，弹体只飞向当时位置作装饰；伤害平减最低 1，减速取最强并刷新较晚到期（[契约](../../packages/contracts/src/td-config.ts)、[模拟](../../packages/demo/src/td/sim.ts)）。 | 需求的实际飞行、碰撞、目标失效及一次命中结算尚无对应塔防契约；现有弹体速度不影响平衡。候选为独立可选行为及新版本/模式，需评审具体接口和迁移。 | 直接将 v1 改为飞行命中会改变现有游戏平衡与契约；须保留 v1 即时结算。横版消费者尚无证据。 |
| 表现与资源 | 塔防 world 解析塔、弹体和 fx 引用；scene 有缺失占位与警告（[world](../../packages/demo/src/td/world.ts)、[scene](../../packages/demo/src/shell/td/scene.ts)）。生图管线记录请求/实际模型及用量中可取得的事实（[image-gen](../../packages/assets/src/image-gen.ts)）。 | 未证实通用发射点、方向与完整事件契约；需核对原图、处理图、提示词与调用记录完整链，服务可用性和参考图未核验。缺失占位不能冒充生成素材。 | asset pack 和两种 shell 是潜在消费者；元数据变更需检查既有包解析与版本。上游未返回模型或用量时不得编造。 |
| 输入、流程和时间 | 塔防 scene 通过 pointer 选择和发动作；模拟有 build/wave/won/lost；横版有键盘移动、跳跃、碰撞、拾取、终点和近距宝箱交互（[塔防 scene](../../packages/demo/src/shell/td/scene.ts)、[横版 scene](../../packages/demo/src/shell/scene.ts)）。 | 本次未证实两关衔接、完整重试、触屏视口、暂停或倍速的一致行为；需单独设计与验证。 | 不改变横版原输入和游戏语义；各能力可选启用。 |
| 测试与真实配置 | `fixtures/packs/last-train` 与 `counter-siege` 存在；[塔防模拟测试](../../packages/demo/tests/td-sim.test.ts)、[可赢性测试](../../packages/demo/tests/td-winnable.test.ts)、横版 world/scene 测试及根 [package.json](../../package.json) 提供验证入口。 | 测试存在不等于本次通过；塔防部分测试注入资源，不能当作真实初始金币的界面通关证明。需追踪真实配置与包版本，并补实际输入、横版回归与逐原语消费者证据。 | 两侧现有配置、公开接口和 fixture 均为回归对象；变更前后使用同一身份与版本记录结果。 |

## 治理与证据边界

[移动收口草案](../../docs/v7.8/移动-收口.md) 明示 UNSIGNED，相关公共 verdict 在所述授权面仍为 `INSUFFICIENT_EVIDENCE`、能力 `BLOCKED`；本需求不改变该状态，也不授权其治理单元。具体影响应在契约兼容票中逐项核对当前有效授权、关闭开关及版本；不把案例通关当作公共 verdict 或时序证明。

本核查未穷举所有公共导出、历史配置、契约治理记录或素材链；这些仍是实施前必须完成的核查，不能把本表当作已获兼容或已通过测试的证明。具体行为设计、契约 diff、迁移方案及版本决定属于后续决策票。
