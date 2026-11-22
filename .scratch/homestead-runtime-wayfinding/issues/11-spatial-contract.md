# 空间与占用的具体契约提案

Labels: wayfinder:grilling
Type: grilling
Status: resolved
Owner: codex
Blocked by: 03, 07, 09

## Question

如何具体表达矩形区域、属性、通行范围、占用身份、放置与移除结果，包括字段、校验、默认值、支持形状、消费者、版本和旧配置兼容？

## Answer

以下为待治理评审的提案，不是已实施契约。

```ts
type Rect = { x: number; y: number; width: number; height: number };
type Region = { id: string; rect: Rect; traversable?: boolean; placeable?: boolean; editable?: boolean };
type Occupancy = { ownerId: string; rect: Rect };
type PlaceResult = { ok: true; entityId: string } | { ok: false; reason: "stale-run" | "phase-closed" | "invalid-area" | "not-placeable" | "occupied" | "insufficient-resource" };
type RemoveResult = { ok: true; entityId: string } | { ok: false; reason: "stale-run" | "invalid-entity" | "already-removed" | "phase-closed" };
```

- 区域坐标和尺寸为整数交付态像素，宽高正数；属性缺省为未知。区域可重叠，显式禁止优先；未知不提供允许覆盖，其他数据错误须诊断。玩法网格映射到矩形，共享层不强制网格。
- 运行时操作携带 `runId`，实体以 `(runId, entityId)` 标识；实体 ID 在一次运行内唯一且不复用，重试或切关新建运行作用域。占用所属 `ownerId` 在当前作用域解释，过期运行请求拒绝。
- 放置失败优先级依次为 `stale-run`、`phase-closed`、`invalid-area`、`not-placeable`、`occupied`、`insufficient-resource`。玩法原子提交实体、占用和余额，共享层提供查询。移除成功原子释放所属占用；`already-removed` 仅在当前运行可确认实体曾存在时返回，否则 `invalid-entity`。
- 首版固定路径为轴对齐折线，显式配置正宽度通行走廊。每段中心线两侧扩展半宽，顶点及端点各加入以该点为中心、边长等于宽度的矩形；并集必须完全被明确允许通行的区域覆盖，且不与禁止区正面积重叠。走廊计算可产生半像素边界，区域坐标仍为整数；不支持其他路径或形状。
- 塔防是预期消费者；横版空间查询接入须证明等价及回归，尚未声称跨玩法验证。新结构进入待评审的新版本或并列格式，旧 `td-config/v1` 保留原解析与运行语义；具体版本名称和迁移随完整提案评审。
