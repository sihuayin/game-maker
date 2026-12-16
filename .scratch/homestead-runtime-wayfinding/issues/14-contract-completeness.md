# 完整契约提案与兼容迁移

Labels: wayfinder:grilling
Type: grilling
Status: resolved
Owner: codex
Blocked by: 11, 12, 13

## Question

如何将空间与战斗类型草图落成完整可评审的序列化契约，确定版本、字段、默认值、校验、消费者适配、旧配置迁移与回滚，并解决事件顺序和时间语义的剩余细节？

## Answer

讨论确定 `td-config/v2` 和 `td-campaign/v1` 的提案方向、严格校验、单关结构、攻击与事件顺序、显式迁移和回滚。结果见[契约提案](../contract-proposal.md)。提案仍有具体表现、切换、适配和运行顺序缺口，已另列后续决策；不声称 schema 完整或已获批准。
