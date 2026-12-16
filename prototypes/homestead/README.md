# 家园守护试玩原型

运行 `python3 -m http.server 4173 --bind 127.0.0.1 --directory prototypes/homestead`，访问 http://127.0.0.1:4173/。

试玩切片入口为 `/playable-slice-prototype.html`。它独立运行，不接入共享运行时。森林和冰雪关从 `maps/` 下的 Tiled JSON 加载路径、障碍与建造位，`tiled-slice.js` 只支持本试玩所用的有限子集。

第二游戏早期功能验证入口为 `/playable-slice-prototype.html?game=stellar`：使用 `stellar/` 下的独立配置和地图，并与家园调用相同的 `core/` 规则入口。能源核心、塔部件和敌人已使用独立的生图素材；金属地面和道路已使用独立生图素材；装饰及固定障碍已使用独立信标和补给箱；敌人使用四帧步行动画，塔的二级底座使用独立素材；实际界面试玩验收仍待完成。家园现有配置不受该入口修改。

新增不同题材时的共享规则、独立内容及当前接入限制见 [多游戏复用说明](MULTI-GAME.md)。

第三款魔法遗迹验证入口为 `/playable-slice-prototype.html?game=magic`：使用 `magic/` 下独立清单、地图、塔、敌人和主题配置，复用同一套核心规则。当前关卡使用已验证的临时星际 PNG 和瓦片图集，正式魔法遗迹素材尚待生成。

森林关使用从既有生成素材加工的连通土路图集，冰雪关使用方形道路砖；道路与地面均由地图图层中的瓦片编号绘制。森林草地、冰雪地面、树木与岩石也来自生成素材；原图、提示词和调用记录保存在 `.scratch/homestead-quality-plan/`。森林道路图集由 `tools/build-forest-road-atlas.py` 从现有铺路素材生成；要绘制正确的转角，应按相邻道路方向选择对应编号。冰霜塔使用独立生成的 `assets/ice.png`；原图与调用记录为 `.scratch/homestead-quality-plan/ice-tower-source.png` 和 `ice-tower-generation.json`。

游戏使用预定插槽和追踪弹体，命中时结算伤害；家园接触使用沿移动轨迹的矩形碰撞近似。尚未实现新的通用空间或弹体契约，两关已有正常初始资源的桌面通关记录（碰撞和炮塔改动后仍需完整复测）。该原型仅供早期体验，不代表需求完成或兼容验收。

森林关包含五个带金色标记的可清理障碍：建种子炮或浆果炮后，点击射程内障碍进行攻击；不同障碍提供不同金币奖励并按地图配置开放建造格。暂停会冻结战斗和倒计时；波次预览显示下一波敌人组成，选中塔显示射程及升级伤害和费用。弹体追踪目标并在接触时结算；旧正式运行时没有改动。当前导入器支持跨格占用和逐格开放，森林关已有一个跨格样例并通过浏览器清障和建造检查；完整连续碰撞、正式 Tiled 契约及两关平衡尚未完成。浆果炮已支持怪物范围伤害，升级会增加范围；冰霜塔升级会延长减速。基础音效由 Web Audio 振荡器原创合成，支持页面内静音；音色仍需试听评审。森林关试玩记录见 `evidence/forest-playthrough.md`；素材评审尚未完成。

跨格障碍的 `occupied` 属性用分号分隔相对格坐标，如 `0,0;1,0`；`buildCells` 指定清除后可建的相对格，如 `1,0`。碰撞层目前仍需为每个占用格提供一个完整格矩形。旧 `buildAfter` 只开放锚点格。

塔的直立底座和可旋转炮口为分离素材，炮口朝向目标并从炮口发射，失去目标后保持最后方向。底座和炮口生成记录分别为 `.scratch/homestead-quality-plan/tower-bases-generation.json` 与 `tower-barrel-generation.json`；三塔炮口采用不同配色。二级底座使用项目生图服务新生成素材；原图、提示词和调用记录为 `.scratch/homestead-quality-plan/tower-upgrade-bases-source.png` 与 `tower-upgrade-bases-generation.json`，切分流程见 `tools/extract-tower-upgrade-bases.py`。

玩法、塔等级、怪物和关卡波次由 `config/manifest.json` 引用的独立配置文件驱动，字段及扩展方式见 `config/README.md`；地图仍由 `maps/` 的 Tiled JSON 提供。

森林与冰雪关的 `decorations` 图层保存纯视觉装饰；种类与图片由 `config/themes.json` 配置，位置不能与道路、建造位和障碍重叠。森林小花从项目生成的森林概念图提取（可用 `tools/extract-forest-flower.py` 重建），小石块及冰雪关雪松、积雪石块复用已有生成素材的缩小版本；它们不阻挡、不参与碰撞或清除。

本地回归检查：`node prototypes/homestead/tests/config-schedule.test.mjs`、`node prototypes/homestead/tests/collision-geometry.test.mjs` 与 `node prototypes/homestead/tests/config-demo.test.mjs`、`node prototypes/homestead/tests/tiled-encoding.test.mjs`。几何检查不能替代真实设备和完整试玩。

在手机尺寸视口中可切换“放大地图”，然后横向滑动地图；再次点击可恢复全图。地图滚动时打开的建造或升级弹层会关闭。实际触屏设备仍需验证。

兔子、狐狸和野猪行走分别使用四张生成帧；原图、提示词和调用记录见 `.scratch/homestead-quality-plan/` 下各动物的 `*-walk-source.png` 和 `*-walk-generation.json`；切帧工具见 `tools/extract-rabbit-walk.py` 与 `tools/extract-animal-walk.py`。
