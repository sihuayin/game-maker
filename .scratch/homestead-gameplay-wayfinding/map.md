# 家园守护核心玩法深化规划

Labels: wayfinder:map
Tracker: local-markdown
Status: open

## Destination

形成可实施、可验收的两关家园塔防玩法深化规格：借鉴《保卫萝卜》的清障、目标选择与关卡策略，明确与现有试玩、瓦片地图和通用运行时的衔接，并给出尽早可试玩的阶段性交接。

## Notes

- 需求依据：[原始需求](../../docs/家园守护塔防试玩需求.md)、[品质提升规划](../homestead-quality-plan/map.md)、[通用运行能力规划](../homestead-runtime-wayfinding/map.md)、[当前试玩说明](../../prototypes/homestead/README.md)。
- 参考资料：[炮塔机制介绍](https://m.ali213.net/gonglue/140910/84429.html)；不同作品和关卡规则不同，参考玩法不等同于全部纳入本项目。
- 继承已确认的两关、各关独立初始资源、三塔、单条正交路径、Tiled 地图、移除不退款、用户尽早试玩和既有兼容治理边界；有冲突先明确记录。
- 每次决策会话使用 grilling 和 domain-modeling；涉及交互表现时使用 prototype 与用户共同评审。地图内只规划，不直接开发或生成素材。
- 本地票以 Status、Owner、Blocked by 表达状态、领取与依赖；一次会话只解决一张非研究票。

## Decisions so far

- [可清理障碍、奖励与建造空间](issues/01-clearable-obstacles.md)：区分可清理与永久障碍，击毁一次发奖、释放占用并按格开放建造，旧障碍默认保持永久。
- [怪物与障碍的手动指定目标](issues/02-target-selection.md)：单一优先目标由可攻击的塔集火，其他塔自动攻击，目标失效或再次点击时取消。
- [三种防御塔的能力与升级差异](issues/03-tower-distinction.md)：种子炮单体清障、浆果炮范围伤害、冰霜花单体减速，各有一次升级。
- [弹体、命中与战斗反馈](issues/04-hit-projectiles.md)：新玩法追踪弹体在命中时结算，浆果炮范围伤害、冰霜花减速，旧版保持即时结算。
- [清障地图与 Tiled 数据契约](issues/05-map-authoring.md)：障碍与清除后可建格显式关联，装配时校验冲突，旧障碍保持永久。
- [两关节奏、评价与平衡证据](issues/06-level-evaluation.md)：首关学习清障，次关体现配合；评价生命与清障，并记录两关及无控制塔真实通关。
- [地图、战斗动作及声音的验收](issues/07-visual-audio.md)：明确瓦片尺度、清障及战斗反馈、生成素材追溯和桌面触屏评审。
- [阶段试玩、兼容与实施交接](issues/08-delivery-governance.md)：按清障切片、完整森林关、双关验收交付，保留兼容与治理条件。

## Not yet specified

- 实际试玩、视觉样张和塔／障碍能力确定后才能细化的素材数量、动画帧、布局与难度数值。
- 真实运行和现有消费者验证后才能量化的性能预算、迁移工作量及治理影响。

## Out of scope

- 复制《保卫萝卜》的角色、关卡和素材，以及未经明确纳入的商业发行、账号、运营、付费、社交与长期收集系统。
- 本地图直接实现代码、生成素材、宣称通关或替治理单元批准冻结契约变更。
