# 多游戏塔防复用与配置组合规划

Labels: wayfinder:map
Tracker: local-markdown
Status: open

## Destination

形成可实施、可验收的塔防复用方案：保持《家园守护队》可玩，能够以独立内容和配置制作另一种风格的塔防，并支持多套地图、塔、敌人、波次及经济参数组合、调试和对照。

本地图交付决策和实施交接，不直接改代码或宣称新游戏已经完成；优先安排尽早可玩的增量验证。

## Notes

- 需求来源：本会话中用户关于第二款不同风格塔防、复用能力、独立参数和反复组合调试的要求；默认以用户已认可的家园玩法为基准。
- 已有参考：[家园配置规划](../homestead-config-wayfinding/map.md)、[家园运行能力规划](../homestead-runtime-wayfinding/map.md)、[试玩配置说明](../../prototypes/homestead/config/README.md)、[森林关试玩记录](../../prototypes/homestead/evidence/forest-playthrough.md)。这些规划和证据提供上下文，不自动决定本地图的新边界。
- 必须比较两套实际实现：[正式塔防配置](../../packages/contracts/src/td-config.ts)及 `packages/demo/src/td/` 与[家园独立试玩](../../prototypes/homestead/playable-slice-prototype.html)。前者契约明确开火即时结算、弹体为表现；后者使用追踪弹体并在命中时结算，禁止静默视为等价。上次对话中“仓库没有正式塔防运行时”的暗示不准确，本图以代码核查为准。
- 用户重视尽早看到效果，配置、地图和生成素材需可追溯；新行为算法与纯参数配置的边界必须明确。旧行为、既有冻结契约及其消费者不得静默破坏；治理和迁移路径按实际适用范围决定。
- 每个决策会话参照 grilling 与 domain-modeling；涉及模块接缝时参照 codebase-design，体验方案需原型时使用 prototype。目录和术语均为待决方案，不把“GameSpec”或已删除的 Creation Project 当作既有项目概念。
- 本地票以 Status、Owner、Blocked by 表示状态和依赖；一次会话最多解决一张非研究票。除非另行授权，调试内容与素材生成仍属于实施阶段。

## Decisions so far

<!-- 已关闭的决策票以名称、链接和一行摘要索引。 -->

- [现有塔防能力与差异核查](issues/01-existing-capabilities.md)：两套实现各有可复用能力，但命中、范围攻击、波次时间和清障等语义不同；代码及测试证据已记录。
- [第二款游戏与复用目标的边界](issues/02-destination-boundary.md)：先以单路线、固定塔位的一关验证两款游戏共用运行能力及独立配置组合，保留既有玩法和契约。
- [塔防核心与表现边界](issues/03-core-boundaries.md)：先从家园提取两款游戏共用的规则核心，表现与规则分离；正式塔防即时结算保留原路径，兼容方案后定。
- [游戏内容包与配置职责](issues/04-content-model.md)：每款游戏有入口及独立配置，素材包分离，跨游戏复用显式锁版本；首版使用秒和世界像素。
- [配置组合、覆盖与生效](issues/05-configuration-composition.md)：默认、关卡、调试组合按序覆盖；列表显式替换，启动前展示来源并严格校验。
- [塔、敌人和效果的扩展边界](issues/06-extensibility.md)：首版沿用家园三类独立攻击与索敌规则；新机制先开发验证，正式塔防保留原语义。
- [地图适配与主题素材接入](issues/07-map-assets.md)：首版适配现有 Tiled 子集，独立主题映射素材，并结合校验和试玩检查地图效果。
- [既有契约兼容与迁移](issues/08-compatibility.md)：正式塔防保留原运行路径，家园经适配进入共享核心；迁移需保留语义并以对照验证。
- [参数调试与组合对照体验](issues/09-debug-experience.md)：按来源查看、独立保存、重新试玩与基线对照；真实运行和配置快照分开记录。
- [多游戏复用与参数对照的验收](issues/10-validation-evidence.md)：两游戏真实试玩并证明共享核心，参数对照、旧契约回归和体验证据分别验收。
- [渐进实施顺序与交接](issues/11-delivery-handoff.md)：先保留家园基线并提取核心，再交付第二游戏、组合对照与综合验收。
- [第二款游戏题材与视觉方向](issues/12-second-game-theme.md)：采用星际基地保卫战，以外星矿区、能源核心和机械敌人形成独立风格。

## Not yet specified

- 第二款游戏的素材数量、关卡布局与实际数值，待首关设计和可玩验证时确定。
- 可复现调试所需的具体性能预算、日志粒度和长时间运行成本，待运行模型与目标设备确认后确定。

## Out of scope

- 直接实现代码、生成或采购素材、发布游戏，或把这张规划地图视为已完成开发。
- 将所有游戏类型纳入统一引擎、实现任意用户脚本，以及账号、付费、社交或运营系统。
- 未经适用的治理流程改变既有冻结契约；自动模拟或测试结果替代玩家对画面和乐趣的判断。
