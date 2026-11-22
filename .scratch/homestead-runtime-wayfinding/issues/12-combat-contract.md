# 目标、弹体与事件的具体契约提案

Labels: wayfinder:grilling
Type: grilling
Status: resolved
Owner: codex
Blocked by: 04, 07, 09

## Question

如何具体表达目标过滤与排序、弹体轨迹和支持形状、发射点、效果参数、生命周期、运行时身份与事件载荷，包括校验、默认值、消费者、版本和旧配置兼容？

## Answer

以下为待治理评审的提案，未实施或验证：

```ts
type TargetQuery = { targetKind: string; range: number; order: "path-progress-desc" | "health-desc" };
type ProjectileSpec = { mode: "track-target"; speed: number; lifetimeMs: number; hitRadius: number; muzzle: { x: number; y: number } };
type HitEffect = { damage: number; slow?: { factor: number; durationMs: number } };
type CombatEvent = { runId: string; sequence: number; timeMs: number } & (
  | { kind: "projectile-fired"; projectileId: string; sourceId: string; targetId: string }
  | { kind: "projectile-hit"; projectileId: string; targetId: string }
  | { kind: "damage-applied"; targetId: string; amount: number; hpAfter: number }
  | { kind: "slow-changed"; targetId: string; factor: number; untilMs: number }
  | { kind: "entity-defeated"; targetId: string; bounty: number }
  | { kind: "projectile-ended"; projectileId: string; reason: "hit" | "target-invalid" | "expired" }
);
```

- 目标类别显式配置，正数圆形射程含边界；排序按路径进度或当前生命降序，平局按运行内生成顺序。路径排序缺所需数据时校验失败。
- 新模式显式启用；速度、寿命和命中半径为正，发射点相对实体锚点并随攻击朝向转为世界坐标。发射时快照正整数伤害及可选减速（系数在 0 和 1 之间、正整数毫秒），命中按目标当时护甲结算；升级或移除发射者不改变已发弹体。
- 首版弹体圆形范围对目标轴对齐矩形作连续相交，考虑目标在步骤中的移动。目标矩形每段线性移动且形状尺寸不变，路径转角拆段；其他形状不静默支持。出生已相交立即命中；零方向保持当前方向并避免无效数值。
- 同一模拟时间的命中按弹体生成顺序处理，每次结算前检查目标有效性。寿命与命中按首次发生时间裁决，恰好到期时命中；一次弹体最多结算一次。
- 事件携带运行身份、运行内递增序号和模拟时间；未发生状态变化不伪造变化事件。表现消费事件但不改变状态，事件不等同现有试玩系统的完整日志。弹体寿命、效果到期与事件使用同一模拟时钟。
- 塔防为预期消费者，横版用途尚未证明；新模式进入待评审版本或并列格式，旧 `td-config/v1` 的即时结算和装饰弹体保持不变。版本、迁移和治理须另行批准。
