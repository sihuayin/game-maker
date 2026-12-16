# 《王国边境》十五关首发工作清单

Tracker: local-markdown
Status: open
Created: 2026-12-01

## 目标

完成十五关游戏的可玩性、素材、验证和微信小游戏首发准备，发布后根据反馈改版。已实现的机制以当前代码为准；规划决策已关闭不等于开发或验收已完成。

## 约束

- 首发单机、无广告、无付费；保留现有进度和星级。
- 先完成十五关再发布；真人反馈不足不阻止按用户计划准备发布，缺失证据如实记录；终关保留双路、路障、首领，不引入绕行。
- 自动测试、界面自动回放、真人试玩和微信真机分别记录，不互相替代。
- 旧票标记过期仅表示被本清单取代，不表示原任务已经完成；历史决策及证据继续保留。

## 工作票据

- [调查《奔奔王国》玩法与借鉴](issues/01-competitor-research.md) — research；依赖：无
- [建立十五关当前版本可玩性基线](issues/02-playability-baseline.md) — validation；依赖：无
- [确定首发玩法改善范围与优先级](issues/03-mechanics-design.md) — design；依赖：01-competitor-research, 02-playability-baseline
- [实现并验证选定的战斗体验改进](issues/04-core-experience.md) — development；依赖：03-mechanics-design
- [验证并调整第一章学习节奏](issues/05-first-chapter.md) — development；依赖：02-playability-baseline
- [验证并调整第二章策略压力](issues/06-second-chapter.md) — development；依赖：02-playability-baseline
- [验证并调整第三章与终关](issues/07-third-chapter.md) — development；依赖：02-playability-baseline
- [完成首发场景与关键战斗素材](issues/08-art-assets.md) — production；依赖：02-playability-baseline
- [验证安卓和 iOS 微信真机](issues/09-device-validation.md) — validation；依赖：04-core-experience, 05-first-chapter, 06-second-chapter, 07-third-chapter, 08-art-assets
- [收集真实玩家的可玩性反馈](issues/10-human-playtest.md) — validation；依赖：04-core-experience, 05-first-chapter, 06-second-chapter, 07-third-chapter
- [完成微信小游戏发布准备](issues/11-release-readiness.md) — release；依赖：09-device-validation
- [建立发布后反馈与改版流程](issues/12-post-release.md) — planning；依赖：11-release-readiness

## 已有基础与历史

- [可玩性决策与交接](../kingdom-defense-playability-wayfinding/implementation-handoff.md)
- [十五关连续性模拟](../../prototypes/kingdom-defense/evidence/campaign-continuity-candidate.md)
- [第八关界面自动回放](../../prototypes/kingdom-defense/evidence/eighth-browser-replay.md)
- [过期的旧版试玩地图](../kingdom-defense-playtest-polish-wayfinding/map.md)
- [过期的广告试验地图](../kingdom-defense-solo-ads-wayfinding/map.md)

## 状态说明

截至 2026-12-02，01、02、03、05、06、07 为 resolved；04、08、09、10、11、12 共 6 票为 open。

- 04：功能回归已有，样板的完整同条件对照仍待补齐。
- 08：第 10、12、15 关主题场景、两名首领素材及授权待完成。
- 09：Android 和 iOS 微信真机验收待执行。
- 10：真人试玩反馈待收集；按用户决定，反馈不足不自动阻止首发准备。
- 11：发布候选、平台资质、提审和实际结果待确认。
- 12：流程草案已准备，实际渠道和发布后执行待确认。

依赖仅表达工作先后，不表示已通过验收。发布后反馈票需在真正发布后执行；各票状态以对应票据为准。

- [首领转身动作美术优化](issues/13-boss-turn-polish.md) — improvement；首发后优化，不阻塞 08 的首领动画判定。
