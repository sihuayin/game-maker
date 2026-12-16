# 现有能力与兼容性核查

Labels: wayfinder:task
Type: task
Status: resolved
Owner: codex
Blocked by: none

## Question

现有 contracts、Runtime、塔防与横版配置、资源管线和测试分别支持哪些需求？逐项提供代码或测试证据、缺口、拟扩展位置、消费者、兼容性及版本影响，并标出需要独立治理的冻结边界。核查不修改实现或批准契约。

## Answer

静态核查与局限见[能力与兼容性核查](../audit.md)。最重要的兼容约束是 `td-config/v1` 将弹体定义为即时结算后的装饰，实际飞行命中不能静默替换旧语义；空间放置与跨玩法消费者亦有缺口。未运行测试，未穷举历史配置与治理；具体契约、迁移和设计留给后续票。
