# 家园守护配置驱动规划

Labels: wayfinder:map
Tracker: local-markdown
Status: resolved

## Destination

形成可实施、可验收的配置驱动方案，使地图、关卡、怪物、波次、塔种和各等级的外观与战斗属性能够按明确规则修改和扩展，并尽早在可玩切片中验证效果。

## Notes

- 依据：[原始需求](../../docs/家园守护塔防试玩需求.md)、[现有配置说明](../../prototypes/homestead/config/README.md)、[当前配置](../../prototypes/homestead/config/game.json)、[已有玩法决策](../homestead-gameplay-wayfinding/map.md)。
- 继承用户已确认的玩法规则和 Tiled 地图方向，优先交付可见、可玩的配置修改效果；不同等级应有可区分的外观，所需素材按已有授权使用生成素材并记录来源。
- 独立试玩先行；Tiled 在装配时转换，现有正式运行时及冻结契约的变更须遵循既有兼容与治理要求。配置采用已有攻击行为的塔和新增攻击算法的边界需要明确。
- 每次决策会话参照 grilling 和 domain-modeling；本地图只规划，不直接实现。以 Status、Owner、Blocked by 表达状态、领取和依赖。

## Decisions so far

- [配置范围、组织与生效方式](issues/01-config-scope.md)：按内容分配置文件，刷新后新局生效，先验证塔与波次修改；新行为算法仍需开发。

- [塔种、等级外观与攻击能力配置](issues/02-towers.md)：塔等级独立配置属性与图片，复用现有攻击模式，新增行为须开发并通过试玩验证。

- [地图尺寸、Tiled 图层与素材映射](issues/03-maps.md)：有限正交地图按配置确定尺寸与素材，保留碰撞规则和旧地图兼容，并验证不同尺寸。

- [关卡、怪物与波次配置](issues/04-levels.md)：关卡独立初始状态，怪物复用已有行为，波次以有序出场组配置并通过试玩验证。

- [配置校验、版本与兼容迁移](issues/05-validation.md)：加载时定位配置错误，提供旧配置迁移，保持冻结契约并验证正反例。

- [配置修改的试玩验收与交付顺序](issues/06-acceptance.md)：先交付配置修改可试玩示例，再适配地图并完成双关和错误验证。

## Not yet specified

- 实际地图、素材和运行测试后才能确定的性能预算、素材数量及动画帧数。
- 真实消费者与运行环境核对后才能量化的迁移成本和兼容影响。

## Out of scope

- 商业运营、账号、支付、社交和任意用户脚本执行。
- 未经既有治理流程修改冻结公共契约；本规划本身不宣称完成代码或通关验收。
