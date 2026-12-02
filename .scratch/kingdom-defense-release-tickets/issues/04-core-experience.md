# 实现并验证选定的战斗体验改进

Type: development
Status: open
Owner: unassigned
Blocked by: 03-mechanics-design
Parent: [十五关首发工作清单](../map.md)

## 任务

实现已确定的决策频率、掉落或宝物协同、反馈改进，复用已有王国支援及战斗规则。

## 完成标准

按规格完成交互和生命周期，覆盖暂停后台、取消、重试、切关与异常随机候选；提供有意义的规则和触控回归，不虚构效果或战绩。

## 样板决策地图

第八关与双渡口的具体决策、对照及交接见[下一轮战术体验样板](../../kingdom-defense-tactical-sample-wayfinding/map.md)；地图未解决前不视为本票已完成。

## 实现证据与边界

`node prototypes/kingdom-defense/tests/ford-decision-integration.test.mjs` 覆盖试守决策暂停、真实队伍校验、返回观察、过线教学与后台恢复；`node prototypes/kingdom-defense/tests/treasure-combat.test.mjs` 验证宝物的实际伤害与路障保护；`node prototypes/kingdom-defense/tests/mobile-interaction.test.mjs` 覆盖支援取消/无效选点、宝物候选不足、后台冻结、重试与切关、真实战绩和窄屏触控。`node prototypes/kingdom-defense/tests/canvas-hud.test.mjs` 检查小屏布局；极端空间不足仍可能隐藏入口，须在微信真机核查。第八关正式配置及对应测试的四处候选修改仍未提交，基线附工作区补丁；自动测试不代表真人理解或最终体验。03 的具体设计地图已解决；真人、Android/iOS 真机分别由 09、10 票跟踪。

**未完成：**第八关原版和候选各三种子的完整随机事件与资源回放、双渡口历史/新版第三波固定侧袭完整同条件对照、实际操作时间及首次教学对照；现有生命周期测试不能代替这些证据。

[双渡口程序对照](../../../prototypes/kingdom-defense/evidence/ford-programmatic-comparison-2026-12-02.md) 已记录第二波四时机及返回观察的 1×/2×新旧对照，以及当前版第三波固定侧袭程序触控；其局限与剩余缺项见记录。
