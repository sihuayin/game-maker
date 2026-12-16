# 拼装拆机原型地图

- 用户授权：在讨论“组装自己的机器、拆掉敌人的机器”及下一轮验证后说“执行”。
- 问题：同一台敌机，两套装配，是否有值得改变的瞄准策略？
- HTML：`prototypes/kingdom-defense/machine-duel-prototype.html`，`assembly-model` 是独立逻辑，`assembly-view` 是页面。
- 说明：`prototypes/kingdom-defense/拼装拆机样板说明.md`。
- 探针：`tools/machine-duel-probe.mjs`，结果 `evidence/machine-duel-probe-2026-12-09.json`；保留失败和45秒未清场。
- 浏览器：`evidence/machine-duel-browser-2026-12-09.json`；实际下载：`evidence/machine-duel-browser-export-2026-12-09.json`。
- 关键决定：部件是独立碰撞目标；主炮伤害不按点击目标直接分账。两条有效瞄准方向，盾板拦截在轴线上自然发生；逐舱独立停止增援。
- 当前结果：固定敌群下，贯穿回旋＋副炮偏向车体，散射分裂＋副炮偏向舱；改变投资会改变代价。玩家是否理解、是否愿意复玩，尚未验证。
- 保留前版：`weapon-assembly-prototype.html`、`weapon-siege-prototype.html`。
- 归档：`codex/prototype-machine-duel-2026-12-09`；仅当前任务文件，用临时 Git index，不切换当前分支，不修改原暂存区。
- 正式战役、微信构建与广告不在此次修改范围。
