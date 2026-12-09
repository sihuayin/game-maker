# 第 10、12、15 关及首领素材验证

验证日期：2026-12-02。基于当前工作区，未更改游戏代码、未发起生图。下列自动结果只覆盖当前候选和所列检查，不能替代完整美术验收。

| 对象 | 现状与本轮结果 | 尚未验证或完成 |
| --- | --- | --- |
| 第 10 关废弃要塞 | 地表为谷地调色，叠加程序地形；第 10 关两处新生成残墙候选。自动检查场景布点与道路、塔位避让和资源分包通过。 | 整体独立主题场景尚未制作；全图、战斗遮挡、小屏及微信真机未在本轮验证。 |
| 第 12 关荒原峡谷 | 谷地调色及程序岩层、既有树石；自动检查主题地形绘制和道路、塔位避让通过。 | 独立峡谷场景未制作；双入口、合流的完整视觉和动态表现、真机未验证。 |
| 第 15 关王城外壁 | 谷地调色及程序垛墙、既有装饰；自动检查主题地形绘制和道路、塔位避让通过。 | 独立城墙门楼场景未制作；双路、路障、首领混战的完整视觉及真机未验证。 |
| 攻城督军和王城统帅 | 当前分别有 17 张候选帧及头像，来源为普通重甲素材逐帧调色和描边；自动检查其尺寸、透明度及相对原帧脚底边界通过。静态对照图显示两者轮廓、武器和姿势仍高度相同，主要通过颜色区分。 | 独立静态形象及独立动作尚未生成，无法对其进行验收；未检查真实运行时动画连贯性、镜像、混战辨识及微信真机。 |

首领静态对照见 [候选帧对照图](release-art-boss-candidate-contact-2026-12-02.png)。其展示待机、四行走帧、四攻击帧、首个受击帧和最后死亡帧；属于素材静态拼图，不是游戏画面或动画效果验证。`art/boss-concepts-v1-recipe.json` 是新首领配方，本轮检查未找到其成图或生成账本；之前的生成尝试已中止，不能把配方当成成品。

## 自动检查

在项目目录运行：

```sh
node --test tests/scene-details.test.mjs tests/asset-loading.test.mjs tests/enemy-asset-manifest.test.mjs tests/wechat-chapters-build.test.mjs tests/tenth-boss-balance.test.mjs tests/fifteenth-boss-balance.test.mjs
python3 tests/boss-variant-assets.test.py
```

结果：Node 测试 6 项通过，Python 检查通过 34 张候选帧及 2 张头像；前者包含场景布点、加载、分包和第 10/15 关战斗规则模拟，后者只验证既有变体的大小、透明度、相对原帧脚底边界及部分残片检查。自动战斗模拟不是动态美术或玩家体验验收。

本轮尝试连接浏览器，浏览器服务返回无可用浏览器；因此没有新的第 10、12、15 关实机截图或动态检查。历史浏览器局部检查见 `release-art-gap.md`，不能代替本轮完整视野或微信 Android/iOS 真机结果。真人试玩亦未进行。

## 关键文件 SHA-256

```text
a2eeefa16b60dbfa2159efa847513e501ba2582d68b8f8a9a08295997ef3035a  config/game.json
05bb88883eaf3cca4f15ac49d1089cdd41b30f2e8293214b2ea32efeabc10f34  scene-details.js
9519b4e662d6821caefd5f4553ee3f7a5af443cb543e8196d8cb5e7dabeb79ec  game.js
adc4f9ac69a6b78ce0bbccf12c96cb8d53b1d0be28fce41452dc1588a3aa8df8  assets/fortress-ruin-v1.png
04c9c0d50aa1e81b8602a009e14257075171483f315471f6a1701c25237cb0d8  assets/animation/siegevisual-idle.png
416fdf0e886dd597f8db8a6acf895d98666acc6990c7db2d2d2a1664da75f156  assets/animation/royalvisual-idle.png
```

以上哈希定位检查时的主要文件，不是完整构建快照或授权证据。素材来源与发布许可仍按 `release-art-rights-register-2026-12-02.md` 核查；08 票仍保持 open。

## 浏览器连接恢复后的补充检查

同日重连本地隔离预览，分别查看第 10、12、15 关开局画面以及第 10、15 关的首领混战静态样板。当前视口内道路、塔位及第 10/15 关路障可见，第 12/15 关双入口与合流可辨。首领与普通重甲在混战样板中仍明显共享形体，主要靠颜色、名称和标识区分。该检查仅覆盖所见视口和静态样板，不代表完整地图、连续战斗、小屏、微信真机或独立素材验收。
