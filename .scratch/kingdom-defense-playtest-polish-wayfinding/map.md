# 《王国边境》微信试玩前打磨

Labels: wayfinder:map
Tracker: local-markdown
Status: superseded

## Destination

形成可交接的微信试玩前打磨规格。让玩家在小屏上看清敌情、完成操作、认出分流和清场的战果，再用同一体验版的真人试玩证据决定王城数值和复玩入口要改到什么程度。

## Notes

- 以已推送的 `f25d30a` 为基线。复用横屏单画布、五关战役、逐帧动作、紧凑倒计时和现有战利品。双渡口检验战中分流，王城检验双路布防与投入取舍。[当前验收记录](../../prototypes/kingdom-defense/验收状态.md#高级关策略与战场反馈2026-11-26) · [高级关策略与战斗爽感](../kingdom-defense-advanced-wayfinding/map.md)
- 试玩目标和开放条件沿用已经确认的方案。后续讨论按现有词汇区分「拨闸」「战中分流」「固定侧袭」「击杀门槛」「常规收入」。[试玩验收决定](../kingdom-defense-advanced-wayfinding/issues/06-playtest.md#answer) · [领域词汇](../../CONTEXT.md)
- 按用户决定，本轮真机专项复测与 8 人玩法试玩均暂缓。已确认的塔身点按和采集方案留在验收票。王城数值和复玩入口等玩法试玩恢复并取得结果后再定。[本轮真机处置](issues/05-playtest-evidence.md#本轮真机处置) · [真人试玩](issues/05-playtest-evidence.md#真人试玩)
- 开放、未认领且前置票均已关闭的子票可以推进。讨论用 grilling 和 domain-modeling，画面与数值对照用 prototype。正式代码实施另行交接。

## Decisions so far

- [微信点地基为何没有打开建造菜单](issues/01-wechat-touch.md#answer) · 边缘塔身进入小屏原型，历史空地基异常进入微信现场复测。
- [小屏横屏怎样让建造、升级和拨闸都好点](issues/02-landscape-ui.md#answer) · 采用地基旁三列两行，纵向空间不足时切回单排。
- [怎样让玩家看懂拨闸后是谁打出了清场](issues/03-combat-payoff.md#answer) · 双桥分别显示分流人数，多杀提示跟随实际出手塔。
- [五关怎样从学会拦截走到自己读敌情和分流](issues/04-campaign-progression.md#answer) · 前三关各练一项操作，双渡口和王城观察独立判断。
- [哪一份微信体验版可以开始真人与真机验收](issues/08-wechat-experience-build.md#answer) · 三项定稿同包生成微信内部预览，王城模拟器触摸现象进入真机复测。

## Not yet specified

- 恢复真机检查后，再根据可复现的机型、战斗阶段和效果判断性能优化的范围。

## Out of scope

- 扩充战役关数、开发独立高难关、永久养成、商业化、开放外部试玩和正式上架。当前范围是现有五关的打磨与验收决策。


## 过期说明（2026-12-01）

依据用户要求，此旧工作地图由[十五关首发新票据](../kingdom-defense-release-tickets/map.md)取代；原有决策和证据保留，过期不代表未完成事项已验收。
