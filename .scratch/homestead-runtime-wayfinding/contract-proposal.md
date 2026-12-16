# 塔防配置与共享原语契约提案

状态：设计提案，未经治理批准、实现或验证。具体字段和行为以本文件及链接决策为评审输入，不改变现有公共接口。

## 格式与兼容

提议新增 `td-config/v2`，一份文件表示一关；以 `format` 严格分派，`td-config/v1` 原样保留即时伤害及装饰弹体。另提议 `td-campaign/v1`，由非空游戏 ID 和有序的唯一关卡 ID、配置引用组成；引用缺失、重复或不支持的格式报错。新版两关独立初始化，不继承资源或塔。

对象严格拒绝未知字段，封闭枚举拒绝未知值，所有数值必须有限，引用必须存在且类型正确。影响规则的字段必填；属性缺省表示未知，`slow` 缺省表示无减速；可选动画按现有资源引用规则处理。校验错误指向字段路径和原因。新行为显式选择，不推断颜色、素材名或坐标的语义。

## 关卡结构

```ts
type Point = { x: number; y: number };
type Rect = { x: number; y: number; width: number; height: number };
type Region = { id: string; rect: Rect; traversable?: boolean; placeable?: boolean; editable?: boolean };
type SpaceSpec = { bounds: Rect; grid: { origin: Point; cellWidth: number; cellHeight: number; columns: number; rows: number }; regions: Region[] };
type PathSpec = { points: Point[]; corridorWidth: number };
type HitEffect = { damage: number; slow?: { factor: number; durationMs: number } };
type LevelStats = HitEffect & { range: number; fireMs: number };
type ProjectileSpec = { mode: "track-target"; speed: number; lifetimeMs: number; hitRadius: number; muzzle: Point };
type TowerSpec = {
  id: string; name: string; asset: string; anim?: string;
  footprint: Rect; cost: number; upgradeCost: number;
  levels: [LevelStats, LevelStats];
  attack: { kind: "single"; targetKind: string; order: "path-progress-desc" | "health-desc"; delivery: { mode: "instant"; visualProjectile?: { asset: string; speed: number } } | { mode: "track-target"; projectile: ProjectileSpec } }
        | { kind: "aoe"; targetKind: string };
};
type EnemySpec = { id: string; name: string; asset: string; anim: string; targetKind: string; hp: number; speed: number; bounty: number; armor: number; leakCost: number };
type WaveSpec = { groups: { enemy: string; count: number; delayMs: number; gapMs: number }[] };
type EconomySpec = { startScrap: number; lives: number; waveBonus: number };
type TdLevelV2 = { format: "td-config/v2"; id: string; space: SpaceSpec; path: PathSpec; towers: TowerSpec[]; enemies: EnemySpec[]; waves: WaveSpec[]; economy: EconomySpec; presentation: PresentationSpec };
```

`PresentationSpec` 的资源引用、地图铺设和 HUD 字段提案见 [表现与运行事件的完整契约](issues/16-schema-completion.md)；上面不是可直接运行的 schema。共享空间矩形、区域及弹体描述可独立引用，网格、塔、金币、波次与路径进度排序归塔防。

区域和边界的坐标/尺寸为整数交付态像素，尺寸正数；网格尺寸和行列数为正整数，ID 非空且各所属集合唯一。路径至少两个不同点，相邻点轴对齐、不得零长，走廊宽度正；完整走廊覆盖明确可通行区域且不与禁止区正面积重叠。放置范围须在边界内并被允许覆盖；禁止优先、未知不允许，边界接触不算占用冲突。塔占用矩形相对建造锚点，网格将点击映射到锚点。详见 [空间提案](issues/11-spatial-contract.md)。

塔 cost、upgradeCost、range、damage、fireMs 为正整数，减速系数严格在 0 和 1 之间、持续时间为正整数毫秒；追踪速度、寿命、半径为正，发射点相对锚点旋转。敌人生命、速度、抵达扣生命为正，金币奖励、护甲为非负；组数量为正整数，延迟和间隔为非负毫秒并相对波次开始。每个目标类别非空且至少对应本关一种敌人；`single` 使用当前有效目标和显式排序，显式选择即时或追踪模式；即时模式的可选装饰弹体不影响结算。`aoe` 即时对范围内有效目标结算。详见 [旧版即时攻击的迁移兼容](issues/18-migration-conflict.md)。

## 运行与事件

运行请求带 `runId`；实体以运行 ID 与实体 ID 共同标识，单次运行内 ID 不复用。放置和移除的结果、优先顺序与原子性见 [空间提案](issues/11-spatial-contract.md)；已发弹体保留发射时效果快照并独立于发射者存续。追踪弹体与移动目标连续求交，转角拆段，寿命/命中比较使用模拟时间；目标失效不结算，同时间命中按生成顺序逐个重检。

每事件含 `runId`、单调递增的 `sequence`、模拟 `timeMs`，载荷见 [战斗提案](issues/12-combat-contract.md)。有效追踪命中顺序为 `projectile-hit`、`damage-applied`、实际发生的 `slow-changed`、死亡时 `entity-defeated`、`projectile-ended(hit)`；死亡目标不再新增减速，效果到期的变化事件以 `factor: 1` 与到期时间表达。事件反映规则结果，表现不反向改变状态。

## 迁移、回滚与评审

旧版继续可直接运行；迁移需显式生成新文件、保留旧文件，不从旧插槽、图片或颜色推导区域属性。无法推导的信息标记待人工补充且不能视为有效新版。保持旧行为的迁移须以同一真实配置及资源包比较加载、建塔、经济、即时伤害与结局；主动选择追踪命中属于玩法变更，不宣称等价。回滚切回旧配置与兼容运行版本，保留旧产物。旧插槽非法 ID 拒绝且不扣费须单独评审及回归。

表现、切关、适配和同刻事件顺序见 [表现、切关与运行顺序的契约缺口](issues/15-contract-gaps.md)，表现字段、事件补充、路径解析和预算失败规则见 [表现与运行事件的完整契约](issues/16-schema-completion.md)。预算具体上限须实施前测量评审并固定；消费者与版本/回滚影响须复核，提交相应治理批准后方可实施受影响部分。公共 verdict 和关闭开关不在此授权范围。

弹体表现引用、敌人碰撞形状、方向基准、控件状态、清单资源包身份和固定步长追踪语义以 [表现引用与模拟时间契约的补全](issues/19-runtime-presentation-gaps.md) 为补充；上述类型草图尚须同步成完整可校验 schema，步长及预算数值须测量和评审。
