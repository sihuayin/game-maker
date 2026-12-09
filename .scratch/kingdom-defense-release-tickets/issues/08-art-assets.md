# 完成首发场景与关键战斗素材

Type: production
Status: resolved
Owner: unassigned
Blocked by: 02-playability-baseline
Parent: [十五关首发工作清单](../map.md)

## 任务

核对现有 10、12、15 关新主题与首领素材的占位和正式资源状态，形成差距清单并完成首发需要的素材。

## 当前验收标准与状态（2026-12-06）

按用户确认，首领动画采用可观察的视觉标准：在已有正常波次样本中，可见的身体和脚部没有明显悬空；攻击帧顺序正确；已观察的主要动作切换没有需要阻断的严重跳变。遮挡、未采到的画面标记为无法判断，不要求从二维图像证明精确物理接触，也不要求有限样本证明所有可能的动作组合。下方历史记录保留当时结论；其中要求精确接地、全部动作逐帧证明及由此保持 open 的表述，不再作为当前首领动画验收标准。

- **首领动画：按本轮样本范围接受。** 两名首领 v191 左向自动辅助正常波次各记录 8 次攻击 1→2→3→4；右向正常资源波次各采到攻击四帧。此前自然死亡样本可见下沉及倒地，画面可见支撑区域未见明显大幅悬空。快速换兵导致攻击倒回的修复由正式绘制自动回归覆盖；未记录的事件不声称已在自然波次触发。现有直接镜像转向可见，不代表存在转身过渡；[独立转身动作](13-boss-turn-polish.md)作为后续美术优化。证据与局限见[收敛验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。
- **场景与资源：按已观察范围完成。** 三关独立主题地表已接入，保留主题装饰与道路；正式布局临时存档下三关适配总览及第二波自然战斗已复验，第 15 关另检查第三波和六敌受控样板。道路、地基和所见敌人及血条可辨，密集敌人之间仍有重叠；有限样本不代表所有帧无遮挡。具体结果见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。
- **小屏、真人与 Android/iOS 微信真机：暂缓，未通过也未失败。** 设备检查仍由 [09](09-device-validation.md) 跟踪。
- **素材权利：风险已接受，未核实。** 用户已决定继续使用现有素材并接受后续处理风险；这不构成授权证明。见[权利决策](../../../prototypes/kingdom-defense/evidence/release-art-rights-decision-2026-12-03.md)。

## 素材清单进度

[首发构建素材清单](../../../prototypes/kingdom-defense/evidence/release-asset-inventory-2026-12-02.json)逐项记录当前干净微信构建打包 PNG 的分包、大小和哈希，制作依据和限制见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)。来源与授权仍待逐项核实；独立场景和首领素材以及小屏、微信真机验收尚未完成，保持 open。

[派生素材追溯清单](../../../prototypes/kingdom-defense/evidence/release-asset-inventory-lineage-2026-12-02.json)为 39 项候选素材记录直接输入与脚本哈希，并可在隔离目录重建核对。原始来源和授权仍待核实，其余素材尚未逐项建立关联；本票保持 open。

[首领与地表上游核验](../../../prototypes/kingdom-defense/evidence/release-boss-upstream-2026-12-02.json)确认相关原图、提示词及账本存在，并在隔离目录重建 20 项上游文件、哈希一致；不构成授权判断。其他素材仍需逐项追溯，独立首领美术、独立场景和真机验收未完成。

## 本轮非真人核查（2026-12-02）

已对当前工作区运行 [15 项自动检查](../../../prototypes/kingdom-defense/evidence/release-art-automated-checks-2026-12-02.json)，覆盖帧、素材加载、章节切换、微信模拟、无广告及首领规则，均通过。重新生成[素材清单](../../../prototypes/kingdom-defense/evidence/release-asset-inventory-current-2026-12-02.json)，并完成 [226 个 PNG 解码及哈希检查](../../../prototypes/kingdom-defense/evidence/release-assets-decode-current-2026-12-02.json)；39 项候选派生和 21 项上游素材在隔离目录重建哈希一致。干净构建的[原始文件测量](../../../prototypes/kingdom-defense/evidence/wechat-build-measure-current-2026-12-02.json)为 11,937,438 字节，非微信压缩上传包大小。

仍未达到本票完成标准：三关地形及两名首领仍是复用或程序绘制候选，尚无独立最终主题图和首领动作；仅有 39 项派生关联和 21 项上游重建证据，不能覆盖全部素材的原始来源及发布许可；Android/iOS 微信真机结果尚未取得。真人反馈暂跳过，不能将候选和自动检查改称正式美术验收完成。内置图像生成工具当前不可用；API 备用方式需用户明确选择且可能产生费用。保持 open。

用户要求使用其他方式生图后，已通过项目已有管线生成一张第 10 关残墙候选，并接入第二章；配方、生成记录及验收范围见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)。完整场景、首领、许可和真机验收仍未完成，本票保持 open。

已建立[素材权利核查台账](../../../prototypes/kingdom-defense/evidence/release-art-rights-register-2026-12-02.md)，归集参考图、生图、派生素材、程序音效和系统字体的现有证据及缺口；台账不代表授权完成。

两名首领静态形象的候选配方已保存为 `art/boss-concepts-v1-recipe.json`。本次管线运行等待约五分钟仍未返回，已中止以避免继续等待和重复调用；未产生可检查的成图或账本，服务端是否计费未知。静态设计、动作及后续场景仍未完成。

浏览器已恢复，补查三关开局及两名首领的混战静态样板，范围和限制见[验证报告](../../../prototypes/kingdom-defense/evidence/release-art-verification-2026-12-02.md)。修复了生图请求在读取响应正文时超时不生效的问题并添加回归测试；重新提交一张攻城督军候选后等待 120 秒仍无结果，主动中止，未取得成图或账本，服务端是否计费未知。无法据此确认超时修复解决了本次上游故障，独立素材仍待制作。

后续只读探测确认服务与配置模型可达，并成功生成攻城督军独立静态及行走、攻击、受击、死亡四格候选，调用与预览详见[候选记录](../../../prototypes/kingdom-defense/evidence/siege-warlord-generation-2026-12-02.md)。尚未接入或验证游戏内动画和真机，也未完成素材权利核查；其他独立素材仍待制作，本票保持 open。

后续接入攻城督军候选，并新增第 12/15 关独立场景物件；自动检查及浏览器观察的范围见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)。王城统帅的独立动作候选存在跨格，尚未接入。完整场景、实战连贯性、微信真机和素材权利仍未验收，保持 open。

王城统帅的攻击图已重新生成并消除跨格，独立候选帧接入第 15 关，构建、帧顺序和分包测试通过。不同动作的武器长短不一致，连续实战、脚底接触点和微信真机仍需检查；完整场景与发布许可尚未完成。详见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)。

## 暂缓：需要真人或实体设备的验收

- [ ] 在 Android 微信真机运行待发布的同一构建，检查两名首领的连续战斗、行走与攻击切换、武器完整性、脚底滑动、混战遮挡，以及第 10、12、15 关的道路、塔位和场景可读性；记录设备、系统和微信版本、构建标识及结果。
- [ ] 在 iOS 微信真机重复上述检查并留证；设备登录、扫码等由设备持有人完成。
- [ ] 根据设备上的实际表现复核画面与动作观感，并记录发现的问题及处理结果。当前模拟和素材拼图不计作真机验收。

按用户决定，以上项目先记录并暂缓；相关验收保持未完成。连续战斗画面也可以在浏览器环境恢复后继续自动检查，不因暂缓真人操作而停止非真人验证。最近一次检查见[王城统帅核验记录](../../../prototypes/kingdom-defense/evidence/royal-real-battle-wechat-verification-2026-12-02.md)。

按顺序继续非真人检查：修正三关新地标可能越出地图边界的问题，完成避让测试、三关浏览器开局视口、最新素材清单及自动回归；范围与尚缺的连续动画、完整主题和许可见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)。本票保持 open。

2026-12-03：攻城督军攻击首帧锤头贴住画布顶部，现为全套帧增加安全边距并重新生成；资源、分包、模拟构建和派生重建通过。细节和限制见[素材差距](../../../prototypes/kingdom-defense/evidence/release-art-gap.md)；本票继续 open。

2026-12-03 非真人续查：新增两名首领中心下半身漂移的近似自动检查和逐帧地面线对照，七项相关回归通过；浏览器不可用，不能确认连续实战及实际脚底接触；三关完整场景仍未验收。当前生图服务配置端点不是 OpenAI 官方 API 地址，实际运营方的适用条款及参考图权利尚需证明，不能凭协议或模型名称推断授权。详情见[续查记录](../../../prototypes/kingdom-defense/evidence/art-nonhuman-followup-2026-12-03.md)，本票保持 open。

2026-12-03 后续：浏览器重新可用，增加隔离首领实时战斗样板，并在两关启动首领与士兵交战；[观察记录](../../../prototypes/kingdom-defense/evidence/boss-live-fixture-2026-12-03.md)说明测试限制。连续动作与脚部仍需更充分证据，场景完整性、素材权利和真机验收仍未完成。

2026-12-03 首领死亡与地面接触复核：两套首领帧边界、近似下半身和死亡帧时序检查通过，但浏览器无可用实例，未能验证连续实战和左右朝向；静态像素不能证明脚底或倒地接触。详情见[核查记录](../../../prototypes/kingdom-defense/evidence/boss-death-ground-check-2026-12-03.md)，此项仍未验收。

新增[首领隔离动画检查](../../../prototypes/kingdom-defense/evidence/boss-isolated-review-2026-12-03.md)：可逐帧、慢速及镜像。浏览器观察到攻城督军倒地末帧身体与地面线存在间距疑虑；尚未修复及完整复核，死亡连贯性和接触仍未通过。

攻城督军死亡图已生成并接入新候选，身体与锤头落地更接近同一线，中心身体区域近似漂移回归通过。浏览器查看左向末帧与第 10 关死亡片段；完整连续动画、两个方向、真实脚底及真机尚未验收。详见[隔离动画检查](../../../prototypes/kingdom-defense/evidence/boss-isolated-review-2026-12-03.md)。

2026-12-03 首领验收工具复核：修正隔离页受击帧率（8 fps）及死亡末帧持续时间（0.2 秒）；帧和时序自动测试通过。当前浏览器无可用实例，连续视觉、双向与实战接触未取得新证据，详见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)，保持 open。

后续新增远程塔隔离战斗入口并在两关浏览器启动；死亡验收播放改为末帧停止。逐帧真实接触点标定、连续记录和完整双向实战仍未完成，详见[动画验证记录](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。

生成两首领双向完整动作素材合成及哈希清单，帧数和时序检查通过；这些并非实战录像，语义接触点和完整实战画面仍未验收。详见[动画验证记录](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。

首领接触候选标记与远程击败隔离按钮续查见[记录](../../../prototypes/kingdom-defense/evidence/boss-contact-ranged-followup-2026-12-03.md)：32 帧候选仍需逐帧语义确认，本轮浏览器不可用，完整远程击败和双向实战未验证。

双向交战隔离样板已增加，样板脚本语法和建造位检查通过；本代理浏览器不可用，尚未验证样板实际生效、双向实战或逐帧实际接触，不能认定通过。范围及剩余步骤见[双向实战样板续查](../../../prototypes/kingdom-defense/evidence/boss-direction-fixture-2026-12-03.md)。

## 当前非真机进度（2026-12-03）

两名首领 32 帧已有素材坐标的[目视近似标注](../../../prototypes/kingdom-defense/evidence/boss-contact-triage-2026-12-03.md)，这是对支撑部位的估计，不是精确实战接地结论。自然波次已分别采集两名首领存活画面；终关补做正常布防与升级后，自然战斗采样末张报告王城统帅进入死亡状态，但胜利弹窗遮挡倒地画面。第十关末段同样被胜利弹窗遮挡，完整自然死亡过程仍未确认。采样器的关卡结束即停止修正已在终关正常对局中运行；取证条件和截图见[自然战斗复查](../../../prototypes/kingdom-defense/evidence/boss-independent-natural-check-2026-12-03.md)。

本轮重新检查三关开局视口，见[第 10 关](../../../prototypes/kingdom-defense/evidence/scene-10-current-2026-12-03.png)、[第 12 关](../../../prototypes/kingdom-defense/evidence/scene-12-current-2026-12-03.png)、[第 15 关](../../../prototypes/kingdom-defense/evidence/scene-15-current-2026-12-03.png)。双路、合流、可见地基及路障清楚，但依然无法由开局视口断定三关全图正式主题完成。场景避让、建造位、敌人素材归属和微信章节打包四项测试及两首领共 34 帧素材检查通过；[当前构建清单](../../../prototypes/kingdom-defense/evidence/release-asset-inventory-08-current.json)为 229 张 PNG、11,749,980 字节原始 PNG，不是上传包体积。来源与发布授权仍未核实；第三方生图服务的适用条款及参考图权利尤其需证明。票据保持 open，真机暂缓。

针对胜利弹窗遮挡末名首领倒地，在正式游戏中保留即时结算与存档，但将胜利弹窗的绘制延后至该首领死亡动画结束；此期间屏蔽操作和结算倒计时，保存失败提示优先显示，失败结算不延迟。浏览器[第 10 关](../../../prototypes/kingdom-defense/evidence/boss-result-delay-10-death-2026-12-03.png)和[第 15 关](../../../prototypes/kingdom-defense/evidence/boss-result-delay-15-death-2026-12-03.png)隔离末敌样板显示倒地过程，之后结算出现；样板人为调整生命，不是自然关卡对局。触控、素材加载、布局、建造、双渡口集成及章节分包回归通过。仍需自然对局的完整连续动画及接地检查；真机继续暂缓。

后续主代理在第十关自然波次复测，采集到首领击败前和倒地过程，胜利弹窗未覆盖倒地画面；路障仍有重叠，不能认定逐帧接地通过，详见[自然战斗记录](../../../prototypes/kingdom-defense/evidence/boss-independent-natural-check-2026-12-03.md)。独立代理完成[主题与权利复核](../../../prototypes/kingdom-defense/evidence/independent-art-scope-rights-2026-12-03.md)：42 项直接派生重建一致，187 项未逐项登记；参考图原始权利及第三方服务商适用条款仍无足够证据，发布许可未核实。三关现有截图不足以证明完整主题；本票仍 open。

终关也已在弹窗时序调整后以正常波次采集自然击败过程，胜利弹窗未遮挡，但金币袋提示遮住倒地身体，详细证据见[自然战斗记录](../../../prototypes/kingdom-defense/evidence/boss-independent-natural-check-2026-12-03.md)。对未登记的 187 项整理了[脚本线索](../../../prototypes/kingdom-defense/evidence/release-asset-provenance-leads-2026-12-03.json)，186 项有待核实候选、兵营图具体脚本待查；不是新增的重建或授权通过。票据继续 open。

本地证据已归集至[素材证据索引](../../../prototypes/kingdom-defense/evidence/release-art-evidence-index-2026-12-03.md)：山道图集隔离重建的 51 个姿态仅重甲攻击第 4 帧像素不同，原因尚未证实；兵营有原图、配方和账本，但现用图尺寸与交付图集切片不同，加工链未定位。两张参考图的来源与发行权利、第三方生图服务运营方及生成时适用条款仍缺外部证据。保留 open。

续查已以原图重现兵营 PNG 的相同哈希，并补充可重复脚本；山道图集差异确认为重甲攻击第四帧左侧相邻帧碎片，已用现有源帧重新生成，其他 50 格像素一致。相关资源加载、建造位和微信章节分包测试通过。更新清单与 229 项潜在替换风险分组见[素材证据索引](../../../prototypes/kingdom-defense/evidence/release-art-evidence-index-2026-12-03.md)。加工可复现不代表发布许可，票据继续 open。

浏览器第二关正常建兵营并启动波次，已观察到角色及建筑加载；尚未捕获重甲攻击第四帧连续过程。[参考图与配方索引](../../../prototypes/kingdom-defense/evidence/release-reference-recipe-map-2026-12-03.json)记录 8 个配方直接声明 style 参考、19 个声明 battle 参考，其中含历史候选；最终构建图片与调用账本的完整依赖尚需逐项关联。发布授权仍未核实。

新增[构建素材直接账本关联表](../../../prototypes/kingdom-defense/evidence/release-asset-direct-ledger-map-2026-12-03.json)：39 项有已登记原图、账本目标和配方线索，兵营有本次重建与账本线索，3 项地表需继续追踪谷地上游，186 项尚待直接账本关联。关联不证明完整输入或授权；保持 open。

对上述 186 项续查后，135 项补充脚本读取的生成图、账本目标和配方线索，51 项记录程序绘制或直接游戏素材依赖及哈希；全部 229 项已有直接来源线索。依赖链的间接上游、历史调用实际输入、代码权利及发行授权仍未核实；票据继续 open。

已形成[间接来源图](../../../prototypes/kingdom-defense/evidence/release-asset-upstream-map-2026-12-03.json)，将两名首领的 36 项配方角色参考关联至概念原图与账本，并补充四张未直接打包的角色基础素材。按已记录链路分类为 style 参考 165 项、battle 参考 55 项、两者均有 4 项、未观察到两图 5 项；分类只是已知线索下界，不证明实际请求输入或授权。发行权利仍未核实，保持 open。

续查[19 份直接关联账本](../../../prototypes/kingdom-defense/evidence/release-ledger-group-audit-2026-12-03.json)，相关目标均有记录及创建时间；另为未观察到参考图依赖的 5 项保存[绘制脚本和哈希](../../../prototypes/kingdom-defense/evidence/release-code-drawn-assets-2026-12-03.json)。账本协议标签不证明运营方和授权；代码作者、历史输入及发行许可仍未核实，保持 open。

士兵基础图已从保留原图隔离重建并与现有文件哈希一致；随后重建士兵待机帧和当前山道角色图集也均一致。可重复脚本与边界见[素材证据索引](../../../prototypes/kingdom-defense/evidence/release-art-evidence-index-2026-12-03.md)。历史实际输入及发行授权仍未核实。

新增 `tools/verify-art-evidence.py`，可复核 229 项现有证据及 340 个相关文件路径；当前无差异，测试覆盖素材变更和账本目标缺失。此工具不验证实际历史输入或发行权利，详情见[素材证据索引](../../../prototypes/kingdom-defense/evidence/release-art-evidence-index-2026-12-03.md)。

复核 19 组账本相关文件：16 组有 manifest，其中 162 个文件哈希匹配；两组首领概念包各 7 个文件也全部匹配。3 组失败运行未保留完整 manifest，其 13 个目标的原图与提示词均存在并记录当前哈希。详见[素材证据索引](../../../prototypes/kingdom-defense/evidence/release-art-evidence-index-2026-12-03.md)；这不证明历史输入或授权。参考图来源及生图服务商条款仍需外部证据，保持 open。

按核实、定向替换顺序形成[权利决策及替换准备](../../../prototypes/kingdom-defense/evidence/release-art-rights-decision-2026-12-03.md)。本地未发现两张参考图的作者或版权 EXIF 信息；项目说明仅称 style 参考由用户提供。具体来源、权利及第三方服务账户适用条款仍需外部线索，无法将风险分组视作最终替换范围或授权结论。保持 open。

已在隔离入口制作程序绘制的箭塔替换探索：16 帧尺寸及解码检查通过，浏览器中可建造并进入战斗；视觉风格与现有美术差异明显，尚不适合批量替换或发布，细节见[样板记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。正式资源未替换，权利和验收仍未完成。

第二版程序绘制样板增加垛口、弓兵及四方向拉弓变化；16 帧基本检查和浏览器加载通过，但弓与动作在游戏尺寸下辨识不足，风格仍与现有手绘素材差异较大，未作为正式资源。详情见同一[样板记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。

金币反馈现避让并裁剪两名首领死亡动画的画面区域，金币仍即时到账，动效及文字继续显示；当屏幕空间不足时裁剪重叠像素。自动测试覆盖避让、裁剪及真实金币到账，资源加载、移动交互和微信分包回归通过。主代理浏览器在第 15 关[隔离样板全画布](../../../prototypes/kingdom-defense/evidence/boss-loot-avoid-full-2026-12-03.png)观察到金币提示在角色下方、未遮住角色；样板注入掉落并调低生命，士兵与路障仍遮挡局部，不等同自然波次或真机验证。

[素材隔离重建审计](../../../prototypes/kingdom-defense/evidence/release-provenance-rebuild-audit-2026-12-03.md)检查 187 项候选脚本输出，其中 185 项与当前 PNG 哈希一致；山道角色图集重建不同，兵营图未定位输出脚本；原先 42 项再次重建一致。当前依赖快照重建不证明历史输入或发行许可，参考图权利及第三方服务适用条款仍未核实。票据保持 open。

2026-12-03 续：箭塔探索的本地配方、生成记录、原图和派生帧新增[98 项证据快照](../../../prototypes/kingdom-defense/evidence/archer-study-evidence-2026-12-03.json)及校验工具；当前文件一致，缺失与篡改检测已验证。首轮抠底及切帧的完整加工脚本未留存，服务运营方、历史实际输入、文本风格权利与发行条款仍未证实，样板也尚不具备正式美术质量；本票保持 open。详细范围见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。

箭塔探索快照已制作[本地 ZIP 归档](../../../prototypes/kingdom-defense/evidence/archive/kingdom-archer-study-2026-12-03.zip)，归档内 98 项与快照一致，临时恢复重验通过；它未备份到其他位置，也不补全历史输入、缺失加工步骤或发行授权。08 继续 open。

已从箭塔证据归档在隔离目录重建后续 40 张候选帧，哈希与快照一致，并限制仅执行固定哈希的已复核脚本；重建起点仍是现有东向切帧，首轮抠底/切帧、历史输入和发行授权未由此补证。详见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)，本票保持 open。

新增[可重复的箭塔原图提取流程](../../../prototypes/kingdom-defense/tools/extract-archer-study.py)，从已归档原图独立生成 5 张候选并通过双重重跑验证；新结果与历史候选不同，不补证历史加工或许可，也未接入正式游戏。详见[探索记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)，本票保持 open。

箭塔的新原图提取已串接到后续加工链，生成 16 张新候选并从归档独立重跑两次，哈希、锚点与顶部首行检查通过；浏览器仅抽查受控南向场景。新结果并非历史请求输入的证明，画风、完整实战和发行授权仍未验收；本票保持 open。详见[探索记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。

箭塔另制作[生成弓手与空塔身合成候选](../../../prototypes/kingdom-defense/evidence/archer-person-versus-drawn-2026-12-03.png)，16 帧两次重建一致、浏览器仅抽查受控南向。其南北瞄准方向仍不准确、角色动作与发行权利未验收，保持隔离；本票继续 open。详见[探索记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。

箭塔南北向新增[投影弓混合样板](../../../prototypes/kingdom-defense/evidence/archer-direction-rig-frames-2026-12-03.png)，两次独立构建及塔身对齐检查通过，浏览器仅采样受控南北方向；头部与身体画风、切向跳变及射击辨识度尚未满足正式质量，生成输入发行许可仍未核实，本票保持 open。

为比较箭塔方向切换，新增同塔[受控转向对照](../../../prototypes/kingdom-defense/evidence/archer-unified-turntable-2026-12-03.jpg)及四方向统一身体候选；自动检查和浏览器静态采样通过，但游戏尺度下动作辨识不足、真实侧脸和生成素材发行权利仍缺，本票保持 open。详见[探索记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。

箭塔统一身体样板新增[移动目标驱动的转向抽样](../../../prototypes/kingdom-defense/evidence/archer-unified-moving-turns-2026-12-03.jpg)：受控路径中游戏索敌观察到四个方向，塔身未见明显跳动；约 900ms 间隔不能证明切换瞬间或完整动画连续，画风和发行许可仍未通过，本票保持 open。

统一箭塔样板新增[移动敌人触发的东转南瞬间帧序](../../../prototypes/kingdom-defense/evidence/archer-turn-transition-east-south-2026-12-03.jpg)，受控路径下约 33ms 采样显示塔身稳定但人物方向直接切换；其他切换、完整自然战斗、画风及发行授权仍未通过，本票保持 open。

箭塔方向切换新增[0.12 秒叠化实验](../../../prototypes/kingdom-defense/evidence/archer-turn-blend-transition-2026-12-03.jpg)，逻辑与受控东转南采样已检查；改善不明显且存在重影及视觉朝向滞后的风险，未接入正式版。其他方向、自然实战、素材质量和发行许可仍未验收，本票保持 open。

箭塔增加[增强弓手动作样板](../../../prototypes/kingdom-defense/evidence/archer-readable-rig-frames-2026-12-03.png)，两次独立构建和受控东向浏览器抽查通过；动作尺寸、风格一致性、其他方向实战及发行授权仍未验收，保持 open。

箭塔候选新增假设 44×44 像素的静态小屏对照，人物及动作仍难辨，暂不接入正式版；正式渲染器四方向选帧、射击方向锁定和锚点测试通过。该检查不等于完整实战、小屏设备表现或发行许可，详见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)。本票保持 open。

后续独立 24 版夸张动作与细箭静态对照仍未通过：动作小、南向遮挡及画风问题仍存，细箭缩小后方向难辨。浏览器本轮无可用实例，未取得 24 版自然战斗；参考图权利及历史服务条款仍缺外部证据。复现与观察范围见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)，本票继续 open。

浏览器随后恢复：24 版已取得南北单塔射击采样及第十关受控末波结算；实际画布仍观察到南向遮塔和北向 A 形箭头。末波使用额外金币、六座满级箭塔及 2 倍速，不是完整自然战斗。详见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)；素材许可仍未核实，本票保持 open。

25 版隔离箭矢裁剪减轻南向塔身覆盖，但出现截断，北向箭头像方向图标；未接入正式版。浏览器受控采样与许可边界见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)，本票保持 open。

已查到发布方标注 CC0 的塔防素材候选；一个为中世纪 3D 包，另一个 2D 包的现代俯视风格不匹配。尚未取得可核验的本地包、评估转换或接入；它们不为现有素材补发授权。链接和核查范围见[权利决策](../../../prototypes/kingdom-defense/evidence/release-art-rights-decision-2026-12-03.md)。

已从第三方镜像固定版本隔离检查 23 张中世纪建筑 PNG，哈希和解码通过；俯视几何画风与游戏不一致，且没有所需人物动作，暂不接入。官方原包未取得、镜像逐文件真伪未核实；详见[权利决策](../../../prototypes/kingdom-defense/evidence/release-art-rights-decision-2026-12-03.md)。

代理开启后取得 Kenney 官方等距塔防包并核查包内 CC0 文本、压缩包完整性和 229 张 PNG；是低多边形静态建筑及地形，未见角色战斗帧，画风也不适合直接替换。此前 8 张镜像样本与官方 PNG 无字节或同尺寸 RGBA 像素完全匹配；未比对加工后的派生关系。详见[权利决策](../../../prototypes/kingdom-defense/evidence/release-art-rights-decision-2026-12-03.md)。旧素材授权和自然战斗验收仍未完成，本票保持 open。

自然首领隔离采样新增全画布 WebM 录制入口；模拟生命周期测试通过，浏览器实际录制与视觉验收仍待完成。录像从首领出现开始，不包含之前波次；详见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。

新增不读取位图或调用生图服务的本地绘制箭塔候选；16 帧可独立重建并修正南向锚点。四方向受控采样仍有南向箭遮塔、北向箭头误读、动作及画风问题，未替换正式素材；也不能据此认定整个正式素材包的发行权利。范围与复现命令见[箭塔替换记录](../../../prototypes/kingdom-defense/evidence/original-archer-replacement-prototype-2026-12-03.md)，本票保持 open。

增强箭塔动作补充受控南北射击与东转南采样；北向另试[实心箭头轮廓](../../../prototypes/kingdom-defense/evidence/archer-arrowhead-north-study-2026-12-03.jpg)，虽不再像 A，却更像方向图标，南向遮挡与小屏可读性仍未解决。均为隔离试验，未接入正式版；素材发行许可仍未核实，本票保持 open。
2026-12-04：自然首领采样面板增加存活、死亡、左右朝向采样数与缓存丢弃张数，以暴露采样范围；浏览器无可用实例，面板尚未实测，也未取得新实战画面。动作引用和素材证据自动检查通过，不等同视觉或许可通过。详见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)，保持 open。

2026-12-05：正式版提示避让增加首领名称及状态后缀范围，第十关受控样板的名称、路障耐久及金币数字已在浏览器抽查，自动回归通过。此样板人为注入并调整首领生命，不代表自然对局或全部位置；自然左向近战、无遮挡接地及完整动作仍待补证。详情见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)，本票保持 open。

2026-12-05：更新位置参考线后，第十关从首波以正常经济完成自然对局；末波 1×，采到首领存活 413、死亡 10、右向 413、左向 0。站立、下沉、倒地的回看及原画布录像见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。线表示游戏位置，不等同真实接触点；路障柱仍遮挡身体边缘，自然左向近战和精确接地仍未完成，本票保持 open。

2026-12-05：第十关正常经济对局中，通过暂停观察并在首领身后部署普通支援，取得攻城督军自然左向近战和死亡采样（左向 36、死亡 10；暂停时可能包含重复画面）；录像及截图见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。士兵遮挡近战下半身，位置参考线不是实际接触点；王城统帅自然左向、完整连贯性及精确接地仍未完成，本票保持 open。

2026-12-05：第十五关正常经济对局中，在北路自然出现的王城统帅身后部署普通支援，取得左向近战采样；左向 120、死亡 11，暂停时可能有重复画面。首领在死亡前恢复右向，因此未覆盖左向死亡；近战士兵遮挡下半身。录像和范围见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)，精确接地与完整动作连贯性仍未完成，本票保持 open。

2026-12-05：终关正常经济及自然首领对局中，近距离使用普通支援，取得王城统帅左向死亡前、死亡中段与末帧采样；详见[首领动画续查](../../../prototypes/kingdom-defense/evidence/boss-visual-audit-2026-12-03.md)。录像含暂停且有时间戳警告，路障柱与身体或武器区域交叠，仍不能据此确认精确接地或完整连续性，本票保持 open。

2026-12-05：增加两首领双向全部动作帧的正式绘制及死亡事件、生命周期自动回归，均通过；具体范围及视觉验收标准见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。共同位置参考不证明真实支撑，自然战斗无遮挡覆盖与完整动画连贯性仍未验收，保持 open。

2026-12-05：第十关正常布防取得攻城督军右向行走、受击和四帧死亡的同步绘制样本；死亡姿态目视未见明显大幅悬空，第一帧部分脚部受特效遮挡。具体截图、波次与限制见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。这不是连续录像，也未覆盖左右全部攻击及切换，不能认定全部接地和动画连贯性通过；本票保持 open。

2026-12-05：第十和十五关正常经济对局中修复路障，取得两名首领右向攻击各四帧的同步绘制画面；人物和武器主体可辨，特效与路障仍影响部分脚部判断。统帅本次还记录受击→攻击 1–4→受击→行走的绘制顺序。条件与截图见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。离散采样不能证明全部动作平滑，左向近战仍有遮挡且缺同步覆盖，保持 open。

2026-12-05：两关正常经济对局用普通支援在首领后方拦截，补到两名首领左向攻击各四帧的同步绘制画面；统帅还记录攻击后左向待机。详情见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。士兵遮挡部分腿脚，截图不是连续录像，完整动作切换和全部接地仍不能验收，本票保持 open。

2026-12-05：补齐两名首领左右方向各一段自然攻击附近的同步连续绘制重建片段，具体对局条件及范围见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。左向士兵遮挡腿脚，右向效果与路障影响支撑判断；片段不涵盖攻击前连续绘制或全部切换，完整动画与全部接地仍未验收，保持 open。

2026-12-05：对两首领 32 帧的既有近似支撑标注和左右镜像重跑正式绘制投影，生成 64 项二维坐标及仅针对像素取整的条件误差；素材与游戏版本哈希及覆盖矩阵见[二维测量报告](../../../prototypes/kingdom-defense/evidence/boss-support-2d-measurement-2026-12-05.md)。支撑部位的语义误差、透视和遮挡无法由取整区间界定，不能认定精确物理接触或全部动作切换通过；本票保持 open。

2026-12-05：第十关正常经济对局中使用隔离预览的一次性自动辅助，在督军自然出现后调用普通支援并取得[左向攻击前转向连续片段](../../../prototypes/kingdom-defense/evidence/siege-natural-assisted-preroll-transition-2026-12-05.mp4)。该片段由同步绘制截图近似重建，士兵遮挡部分身体与腿脚；自动辅助读取首领位置，不能视为无辅助试玩。辅助的单次执行和暂停行为及采样器测试通过，详细条件见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。遮挡区域接地及全部状态转换仍未验收，本票保持 open。

2026-12-05：隔离采样器增加同一次绘制的中间画面与最终画面对照，自动测试和浏览器受控样板验证通过；样板中中间画面可避开随后绘制的士兵，但已有圆环仍在。该画面不能代替真实最终画面或物理接触测量；自然战斗需重新采集，全部动作与接地仍未验收。详见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，本票保持 open。

2026-12-05：新版采样器重新采集两场正常经济对局：督军在自动辅助普通支援拦截下取得左向攻击四帧和右向死亡四帧；统帅通过波间正常修路障取得右向攻击四帧，未采到死亡。中间绘制与最终画面、对局条件和遮挡范围见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。可见支撑轮廓接近道路，但部分士兵、圆环、武器交叠，离散姿态无法证明所有动作流畅或精确物理接触；本票保持 open。

2026-12-05：统帅北路自动辅助普通支援在正常波次成功拦截，补得左向攻击四帧、中间绘制与最终画面对照，以及攻击前后连续绘制重建片段；自动辅助行为回归通过。支撑部位仍部分受士兵和圆环遮挡，片段仅覆盖一次局部交战，不能认定全部动作和精确接地通过。条件及证据见[独立验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，本票保持 open。

2026-12-05：针对统帅横斧后直接竖斧的视觉疑点制作[双方向回收动作对照](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，候选复用举斧帧作为回收过渡，但存在身体逆向切换，尚未在战斗中验证，未修改正式版。动作连贯性与遮挡下支撑仍未完全验收，保持 open。

2026-12-05：隔离预览增加统帅收势切换并通过自动回归，浏览器受控左向近战确认候选按 1→2→3→2 绘制；[并排片段及局限](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)记录两次不同时间的样板交战，不是同状态或自然波次。候选仍有逆向姿态及士兵遮挡，未证实整体改善，未接入正式版；08 保持 open。

2026-12-05：新增同一次游戏绘制的原版与候选收势对照，自动回归验证坐标、朝向和画布恢复；浏览器受控样板取得双方向中间画面，条件及截图见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)。它消除了单帧位置与背景差异，但不能证明整段流畅，且不代表自然战斗和精确接地；候选未接入正式版，本票保持 open。

2026-12-05：同状态连续对照扩展到完整攻击及后续 500ms，浏览器受控样板取得左右方向连续绘制重建片段；同位置及画布恢复自动回归通过。候选复用举斧帧导致身体与手臂也回到举斧造型，尚不足以认定自然收势；保持正式版，待制作独立收势素材。遮挡和二维画面仍限制支撑判断，详见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-05：以内置现有挥击图制作局部旋转武器的独立候选，隔离预览取得左右向受控战斗截图及右向连续片段；候选接回待机仍存在身体和武器的大幅切换，尚无依据接入正式版。工具、素材来源及局限见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，08 保持 open。

2026-12-05：按用户要求使用 imagegen CLI 生成统帅独立收势图，记录输入、提示词和原图哈希；洋红抠底产生两种隔离候选，浏览器受控近战检查双向及右向连续片段。生成帧盔甲、比例与原角色存在差异，待机切换、自然战斗、精确接地及服务和素材权利尚未验收；未覆盖正式素材。详见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-05：CLI 以正式待机为外观基准生成第二版收势，抠底并取得浏览器受控近战双向截图和右向连续片段；斧柄更接近竖持，生成帧盔甲与比例仍有漂移，尚缺同状态对照和自然战斗证据，未覆盖正式帧。提示词、输入、哈希及限制见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-05：隔离采样器补充第二版与正式帧同状态连续对照，自动测试通过，浏览器受控近战采得双方向对照影片；候选斧柄略斜但人物轮廓仍有生成漂移，尚不能认定整体更自然，未覆盖正式帧。自然战斗及遮挡下支撑仍未验收，详情见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-05：统帅正式攻击第四帧改为基于原帧的斧柄局部旋转，保留角色盔甲和腿部，旧帧已备份，重建流程及自动回归通过。初版候选取得自动辅助正常波次同状态对照；最终版增加腿部遮挡保护并在浏览器受控样板抽查，不能将初版影片当作最终版实战证据。最终版自然战斗双向及遮挡下接地仍待验证，详见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-05：最终正式帧哈希核对后，补采第十五关左右向自然波次攻击附近的同状态连续绘制：左向通过自动辅助普通支援拦截，右向正常修复路障后自然攻击；两局均剩 8 命、漏怪 2。影片为同步中间绘制截图重建，分别观察到第四帧后受击与行走；仍不覆盖所有动作，遮挡及二维画面限制支撑判断。详情见[对照报告](../../../prototypes/kingdom-defense/evidence/royal-recovery-comparison-2026-12-05.md)，本票保持 open。

2026-12-06：修复收势帧更新后支撑标注仍引用旧素材哈希而导致的投影审计失败；确认近似靴底标记邻域像素未变，保留新旧哈希并重跑 32 帧双向投影和对照图，新增版本一致性回归。标记仍是近似估计，不能据此证明精确物理接触或所有动作连续；详情见[二维测量报告](../../../prototypes/kingdom-defense/evidence/boss-support-2d-measurement-2026-12-05.md)，本票保持 open。

2026-12-06：修复两名首领攻击动画播放中再次发生士兵或路障伤害时倒回首帧的问题；战斗伤害与冷却不变。新增两首领交替伤害事件与下一次攻击的正式绘制回归，触控和微信分包测试通过；同一动画周期内多次命中不会各自重播完整动作。新版自然战斗画面及遮挡部位仍待验收，详情见[验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，本票保持 open。

2026-12-06：v191 第十五关正常金币对局以自动辅助普通支援引发统帅左向近战，同步实际绘制记录 8 次攻击各按 1→2→3→4 顺序，另保留一次攻击附近的最终画面重建片段；本局是否触发快速换兵条件未记录。士兵遮挡支撑，督军和新版自然右向仍未复采，详见[验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，本票保持 open。

2026-12-06：v191 第十关正常金币对局以自动辅助普通支援引发督军左向近战，同步绘制记录 8 次攻击按 1→2→3→4 顺序以及右向死亡四帧，保留攻击附近的最终画面重建片段。本局未记录换兵事件；士兵和效果仍遮挡部分支撑，新版自然右向攻击及其他动作未全部复采，详见[验收报告](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，本票保持 open。

- 2026-12-06：v191 已补采督军、统帅正常资源自然波次右向攻击 1–4 的最终画面；详见[验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。静态姿态不足以验收全部连续动作，遮挡和二维视角也不能证明精确物理接触；票据仍 open，真人、小屏和微信实体真机暂缓。

- 2026-12-06：复核 v191 两名首领自动辅助自然近战的攻击前后片段，并保留等比例抽样序列；当前朝向以镜像直接切换，没有单独转身帧，士兵遮挡部分腿脚。正式绘制、收势素材重建和 32 帧双向投影回归通过，细节见[验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。本次没有足够证据确定锚点应如何调整，未宣称全部动作或精确接地通过；保持 open。

- 2026-12-06：针对缺少首领转身帧试验左右镜像透明混合；[素材对照](../../../prototypes/kingdom-defense/evidence/boss-turn-crossfade-study-2026-12-06.png)显示双武器与轮廓重影，未接入正式版。解决朝向跳转仍需与现有造型一致的独立转身素材及实战验证；不能将混合作为已完成修复。

- 2026-12-06：按既有 CLI 授权生成两名首领的独立转身候选并制作[对照](../../../.scratch/kingdom-defense-boss-review/turn-candidates-2026-12-06/turn-comparison.png)；候选存在造型偏差，统帅未形成可信的朝向中间帧，未接入正式版。生成、加工、哈希与范围见[验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)；该问题仍未解决。

- 2026-12-06：两名首领使用正式待机双向参考生成第二版正面转身候选，并制作静态及待机转向对照；候选仍有服饰与武器偏差，未接入正式战斗。素材、提示词、哈希和范围见[验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)，转向修复与接地验收仍未完成。

- 2026-12-06：隔离入口加入可关闭的 110ms 首领转向候选，并以左右受控样板检查；候选会覆盖部分攻击提示，且样板重建了首领，不能代表自然转向。修正采样器将请求帧误标为实际素材的问题；实验和采样测试通过，未接入正式版。见[验收记录](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)。

- 2026-12-06 独立场景复核：以诊断相机取得 10、12、15 关 1000×550 全图，并自动使用正常起始金币观察各关首波少量敌人。三种主题地标可见但共同草地道路占比高；第 15 关路障提示与附近敌人血条存在重叠风险。动态观察仅限首波少量截图，密集混战及后续波次尚未验证，08 保持 open；方法和[截图记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：针对第 15 关观察到的耐久提示与敌人血条重叠，将实际血条区域加入提示避让，新增正式战场绘制回归；建造位、画布 HUD、微信分包检查通过。尚未取得修改后的自然战斗画面，三关密集波次与屏幕边缘遮挡仍待核查；详见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v192 第 15 关浏览器隔离临时进度从首波正常布防，首波路障附近截图中耐久提示与敌人血条均可见且未相互压住；第二波保存了南路敌群截图。具体范围见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。三关后续密集战斗及屏幕边缘未全面复验，仍 open。

- 2026-12-07：补查 v192 第 10、12 关第二波及第 15 关第三波正常资源战斗；第 10 关路障提示未压住附近血条，第 12 关合流处三条血条可辨，第 15 关工兵攻击路障时提示未压住血条但覆盖部分身体。截图及限制见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)；尚未捕获第 15 关路障附近密集敌群，保持 open。

- 2026-12-07：针对路障提示盖住工兵身体，将角色近似绘制范围加入提示避让；受控战场测试检查角色与血条不重叠，建造位、HUD、微信分包回归通过，浏览器入口升为 v193。屏幕边缘及第 15 关自然波次密集敌群尚未复验；[范围与限制](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：路障耐久提示改为有屏幕边界及 HUD 约束的多方向搜索，优先避开角色和血条；空间不足时保留可见并选择候选中重叠最少的位置。边缘、密集和无空位自动回归及建造位、HUD、微信分包检查通过；v194 自然密集战斗尚未复验，具体限制见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v194 正常战斗复验发现工兵破障标记遮住路障耐久；已让战斗标记避让耐久标签，新增绘制回归并通过相关检查。v195 [终关第三波画面](../../../prototypes/kingdom-defense/evidence/scene15-v195-barricade-2026-12-07.png)中耐久与缩短标记均可见，未互相覆盖；实际边缘和路障附近密集敌群仍未覆盖，08 保持 open。

- 2026-12-07：v195 隔离样板将六名敌人布置在第 15 关路障附近，浏览器初始及拖动画面中耐久与可见血条未互相遮挡；单位彼此重叠，实际屏幕极边及密集状态的战斗标记未覆盖。结合自然工兵战斗截图，按局部范围记录，见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)；08 保持 open。

- 2026-12-07：修复 v195 路障远离视口时耐久标签仍被夹到屏幕边缘的问题，v196 增加视口外不绘制逻辑；密集角色与工兵标记、视口外标签的自动回归通过。v196 尚未新增浏览器画面或真机结果，详见[三关复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v196 浏览器隔离样板以六敌及人为镜头设置复验边缘和视口外：耐久与缩短工兵标记可见且不重叠，路障离开视口后耐久标签未滞留边缘；这是受控样板，非自然波次或真机。[截图和范围](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：工兵破障后，路障状态控件在 2 秒战斗时间内显示工兵警示及实时耐久，作为浮动提示受遮挡时的补充；触控、紧凑 HUD 和微信分包回归通过。控件仍受现有界面布局限制，本轮未作真机或浏览器视觉验收；[详情](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v197 第 15 关正常经济自然第三波[浏览器截图](../../../prototypes/kingdom-defense/evidence/scene15-v197-engineer-alert-2026-12-07.png)显示工兵警示与实时路障耐久；没有页面错误，设备验证继续暂缓。

- 2026-12-07：试作三张独立程序绘制平铺地表；2×2 预览无明显硬接缝，但画面过平且重复，与现有风格不一致，未接入。候选及脚本见[地表试作](../../../.scratch/kingdom-ground-study/README.md)；完整独立主题仍未完成。

- 2026-12-07：使用已授权生图 CLI 和现有地表风格参考，生成三关独立地表候选；手绘风格改善，但平铺重复明显，峡谷颜色可能混淆道路，尚未进行游戏内验证或接入。[候选与限制](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：三款生图地表接入隔离预览检查开局，峡谷偏亮经调暗后道路对比改善，首波局部画面可辨；王城地表重复仍明显。尚未完成全图、密集战斗及分包验证，未接入正式资源；[截图与限制](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：试用镜像扩展生成 512×512 地表以消除外侧接缝；王城隔离图可见石块镜像对称，仍有重复感，未接入正式资源。三关后续动态及正式分包尚未完成，详见[复核](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：以 512 像素原图周期边界校正替代镜像拼接，三关隔离开局道路及地基可辨，王城显著镜像对称减少；仍有纹理重复，完整地图、战斗和正式分包未复验，未接入正式素材。见[记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：试用 1024 像素周期地表减少重复；隔离王城画面显示石块被放大、与角色和塔的比例不协调，未接入正式资源，预览已恢复 512 候选。[记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：以不同偏移和周期权重扩展候选纹理；王城隔离预览的规律重复减少，但石块被混合模糊且尺度偏大，未接入正式游戏。另两关及候选分包本轮未验证；[试验记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：尝试在正式地表上叠加地图级主题色，王城隔离画面出现明显规则色斑，未接入正式版；主题美术仍未完成，见[记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：CLI 生成细尺度王城地表并进行周期边界处理；隔离开局双路和地基可辨，接边数值已记录。候选约 1.65 MB，尚缺战斗、正式分包和内存验证，未接入正式资源；要塞与峡谷同尺度素材仍缺。[详情](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：补充要塞、峡谷细尺度生成候选并进行隔离开局检查；峡谷道路与地表有对比，要塞草丛仍偏大。三张候选各约 1.6–1.8 MB，现有正式资源分包测试通过但候选尚未进入构建或设备验证；见[场景记录](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：三张细尺度候选缩至 512，各约 0.43–0.50 MB；隔离开局道路和地基可辨。临时副本微信构建成功且分章归属正确，所计为原始文件大小；候选战斗及真机内存仍未验证，未替换正式资源。[详情](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：三张 512 候选地表分别进入第 10、12、15 关正常经济首波；局部截图中道路、敌人与所见血条可辨，王城路障标签未压住血条。仅覆盖首波局部，未替换正式资源；[截图和范围](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：三张已作隔离首波和临时分包检查的 512 地表接入正式资源，保留旧版及生成输入；加工重建与候选哈希一致，正式资源加载、场景布点、建造位、微信分包回归通过。尚未新增正式入口画面或候选后续密集波次、完整地图检查；真机按用户决定暂缓。[记录与清单](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v198 隔离临时进度入口不使用地表覆盖映射，三关加载正式新地表并查看适配视图；道路和主题可辨，但调试按钮与 HUD 遮住部分地图。第 15 关另看六敌受控样板，未覆盖自然后续密集波次；[画面及范围](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：从正式页面生成仅替换为内存存档的复验入口，三关适配视图无实验按钮；新地表下第 15 关正常经济第二、三波已观察，敌人、道路与工兵/耐久提示可辨。第 10、12 关后续自然波次尚未复验；[画面与边界](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。

- 2026-12-07：v198 正式布局临时进度补查第 10、12 关正常经济第二波；道路、敌人及血条可辨，密集敌人互相重叠。结合三关新地表接入、总览、首波及终关第三波样本，按已确认的可观察范围完成 08，状态设为 resolved；不代表所有波次、真人、小屏、微信真机或许可已通过。[验证范围](../../../prototypes/kingdom-defense/evidence/scene-full-review-2026-12-06.md)。
