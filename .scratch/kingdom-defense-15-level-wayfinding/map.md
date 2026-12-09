# 《王国边境》十五关战役与玩法扩展

Labels: wayfinder:map
Tracker: local-markdown
Status: resolved

## Destination

形成可交接的微信小游戏十五关战役实施规格：保留现有五关，新增十关，明确新敌人、新塔与关卡机制如何共同丰富决策，以及完整体验的验收与发布条件。

## Notes

- 用户确认十五关完成后再发布；首发为无广告、无付费的单机版本。关卡内策略和逐步解锁为主，不以局外永久成长为目标。新旧场景结合，每关应有明确的战术差异。
- 已有五关、五种攻击塔、兵营、三种敌人、双路线、分流闸门和战利品。现有五关候选版曾上传微信开发者工具，但不等于已审核或上线。十五关选关分页已有初步实现；新增十关和新机制尚未实现。[现状与玩法](../../prototypes/kingdom-defense/README.md) · [验收记录](../../prototypes/kingdom-defense/验收状态.md)
- 决策票使用 grilling 和 domain-modeling；需要比较具体操作或视觉时使用 prototype；涉及外部事实时使用 research。原型、自动模拟与真人试玩分别记录，不能互相冒充。
- 沿用本地 Markdown 跟踪：每票记录类型、状态、负责人和阻塞关系；开放、未认领且所有前置票已解决的票属于可推进前沿。每个会话只解决一张非调研票。此地图为规划，不直接交付游戏或发布。
- 遵循用户决定，真人反馈不足不再阻止规划推进；发布前的实际设备、平台审核和质量验证要求需明确，不把尚未取得的证据当作已通过。

## Decisions so far

<!-- 已解决的决策票以一行索引及链接记录。 -->

- [微信小游戏发布有哪些当前平台要求](issues/08-wechat-requirements.md#answer)：已核查官方审核、备案、包体和隐私资料，账号实际资质仍待核实。
- [十五关如何组织战役节奏和战术学习](issues/01-campaign-arc.md#answer)：三章各五关，后十关由单项学习过渡到组合与终战，任意星级顺序解锁。
- [哪些关卡机制能带来不同的战术选择](issues/02-core-mechanics.md#answer)：第八关优先引入需花金币修复、为防线争取时间的路障。
- [新敌人怎样改变防守与应对方式](issues/03-enemies.md#answer)：第六关引入保护同伴的旗手，路障教学后引入工兵，首领强化已学威胁。
- [路障的完整规则与补救怎样设计](issues/11-barricade-rules.md#answer)：确定耐久、攻击与波间修复规则；正式数值及游戏内验证另行完成。
- [新旧场景怎样支撑十关不同战术](issues/05-maps-and-art.md#answer)：七关复用主题并重排布局，三关采用新场景；终关绕行另行验证。
- [十五关素材如何分包并保证加载可恢复](issues/10-resource-packaging.md#answer)：采用共享素材与章节按需分包，失败可重试或返回；最终包体和真机表现待验收。
- [新敌人的战斗规则怎样落地](issues/12-enemy-combat-rules.md#answer)：旗手提供不叠加的区域减伤，工兵强化破障；实战参数与可读性待验证。
- [新塔和解锁怎样扩展构筑而不挤掉旧塔](issues/04-towers.md#answer)：第七关引入不直接造成伤害的标记塔，强化已有塔的攻击并保留旧塔通关目标。
- [终关绕行是否值得加入](issues/14-finale-routing.md#answer)：首发终关保留双路、路障与首领，不加入额外绕行。
- [路障战斗试验场景怎样准备](issues/17-barricade-testbed.md#answer)：已提供共享规则驱动的可操作草案，仍需实战和真机验收。
- [新敌人与标记塔战斗试验场景怎样准备](issues/18-enemy-testbed.md#answer)：已提供可调的共享规则隔离试验；数值、视觉与完整关卡尚待验证。
- [第八关完整教学试验怎样准备](issues/19-eighth-level-prototype.md#answer)：已提供四波可操作草案，真实设备与最终定数仍待验证。
- [第八关路障怎样验证与定数](issues/13-barricade-validation.md#answer)：40 金、120 耐久作为开发候选，最终数值留待正式关卡与真机验收。
- [同一次攻击的旗手保护怎样一致结算](issues/20-attack-protection-snapshot.md#answer)：隔离试验按每次攻击前状态统一结算，后续攻击重新计算。
- [第七关标记塔教学试验怎样准备](issues/21-seventh-level-prototype.md#answer)：已准备四波触摸原型及双布防记录，真人、微信设备和正式数值仍待验证。
- [标记塔实战规则与平衡怎样确定](issues/16-mark-tower-validation.md#answer)：确定选敌、标记和升级的开发候选；等投入模拟提示偏弱，最终平衡待正式验收。
- [第六关旗手教学试验怎样准备](issues/23-sixth-level-prototype.md#answer)：已准备四波旗手教学原型及两种布防，真实玩家理解和微信真机仍待验证。
- [新敌人实战与可读性怎样验证](issues/15-enemy-validation.md#answer)：旗手范围 100、减伤 30% 作为开发候选；工兵试验参数与真机、平衡验收交接开发阶段。
- [老玩家存档怎样衔接十五关战役](issues/06-save-and-progression.md#answer)：保护旧成绩及星级，依据第五关通关解锁第六关，迁移失败保留原始数据。
- [怎样证明十五关可玩且玩法变化有效](issues/07-balance-and-evidence.md#answer)：确定全关卡、多打法、存档及微信真机验收门槛，执行结果仍待开发后取得。
- [第二章与终关首领如何强化已学威胁](issues/25-boss-design.md#answer)：确定督军围绕路障施压与统帅双路终战；终关加速为待验证候选。
- [第六至十五关怎样形成可制作的逐关蓝图](issues/24-level-blueprints.md#answer)：确定十关首轮地图、资源与波次候选，第九关引入工兵；引擎适配和平衡待验证。
- [首发后怎样收集反馈并安排改版](issues/26-post-release-feedback.md#answer)：开通可用的主动反馈入口，人工分级处理并定期复盘；实际渠道待核实。
- [什么规格足以交接十五关制作与发布](issues/09-handoff.md#answer)：用户确认实施交接规格；开发、平台核实与验收仍待执行。

## Not yet specified

规划范围内没有尚待成票的决策。逐关平衡、素材尺寸、制作成本、设备性能、反馈入口及账号资质属于开发和发布阶段的实施与实测事项，已列入交接规格。

## Out of scope

- 多人、排行榜、无关游戏项目及局外永久养成；首发商业化（广告和付费）不在本次版本范围。
- 实际开发、提审及发布是本地图完成后的交接工作，不在决策票中视为已完成。

- [正式第八关路障平衡与真机验收](issues/22-eighth-release-validation.md)：正式实现后的实测与定数属于规划交接后的工作；其验收要求转入十五关验收规划。
