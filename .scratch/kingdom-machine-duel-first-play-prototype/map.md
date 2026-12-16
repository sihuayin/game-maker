# 首次拆机体验地图

- 授权：用户“执行”；目的是减少首次体验负担，保留拼装、停工因果和拆解取舍。
- 页面：`prototypes/kingdom-defense/machine-duel-first-play-prototype.html`。
- 说明：`prototypes/kingdom-defense/首次拆机体验样板说明.md`。
- 模型 `assembly-model`：新增 `firstPlay()` 标志和稀疏首波，核心装好自动投资副炮，`demo()` 独立循环演示。完整终局机制保留。
- 页面 `assembly-view`：开始一个入口；选择卡真实弹道演示；选完接战；只显示当前目标和最近威胁；结果两个入口，详细数据收起。
- 探针：`tools/machine-duel-first-play-probe.mjs`；`evidence/machine-duel-first-play-probe-2026-12-09.json`。含普通终局与前版对照、首次体验8条成功和失败、演示规则边界。
- 浏览器：`evidence/machine-duel-first-play-browser-2026-12-09.json`、`evidence/machine-duel-first-play-browser-export-2026-12-09.json`。
- 结论限度：操作流程可跑，尚待无讲解真人试玩验证理解和主动重玩；没有宣称简化已达商业标准。
- 前版保持：`machine-duel-feedback-prototype.html`。
- 归档：`codex/prototype-machine-duel-first-play-2026-12-09`；临时Git index仅加入本任务文件，不切换当前分支、不改既有暂存。
