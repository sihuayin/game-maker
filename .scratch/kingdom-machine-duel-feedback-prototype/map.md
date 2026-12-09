# 拆机反馈原型地图

- 授权：用户“执行 看看效果”，聚焦弹道价值、逐舱停工反馈和一次低负担转火取舍。
- 页面：`prototypes/kingdom-defense/machine-duel-feedback-prototype.html`。
- 说明：`prototypes/kingdom-defense/拆机反馈样板说明.md`。
- 原版保留：`machine-duel-prototype.html`；其归档 `codex/prototype-machine-duel-2026-12-09`。
- 模型：`assembly-model`。完整围攻战斗数值不变；轨迹、接触提示、事实记录为显示状态。新增 `dilemma()` 为明确标注的预设残局。
- 页面：`assembly-view`。两种瞄准入口；新增逐舱倒计时与停工条，盾板碎片和残骸。首发前选方向。
- 探针：`tools/machine-duel-feedback-probe.mjs` → `evidence/machine-duel-feedback-probe-2026-12-09.json`。比较原版24条围攻时间与统计，另保留12条残局策略结果。
- 浏览器观察：`evidence/machine-duel-feedback-browser-2026-12-09.json`，下载原始记录 `evidence/machine-duel-feedback-browser-export-2026-12-09.json`。
- 结论：规则后果能显示并复现，尚未验证人类感知、重玩或留存。该残局在有副炮时直攻车体的城堡损伤较低，不能夸大为两条同等最优路线。
- 归档：`codex/prototype-machine-duel-feedback-2026-12-09`，使用临时 Git index 仅收录本任务，不切当前分支，不动既有暂存。
