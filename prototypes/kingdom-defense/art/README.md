# 王国边境美术

`style-reference.png` 是用户提供的风格参考，仅供创作对照，不作为游戏画面使用。新素材通过项目的 `game-maker pack` 管线，以这张参考图与 `style.json` 共同约束风格；使用本地配置的 `gpt-image-2.5` 生图服务。原图、实际提示词与用量记录分别位于 `generated/` 的 `authoring/generated/` 和 `ledger.json`。配方为 `style-test-recipe.json`、`main-recipe.json`、`road-recipe.json`。

目标为斜俯视的原创奇幻塔防，森林绿、土路金、灰石与青蓝魔法为主色，使用有轮廓的手绘插画。

重新运行引用原始参考图的生图配方前，将对应参考图放到本目录下的 `style-reference.png` 或 `battle-reference-v2.png`。浏览器试玩、微信打包和现有原图后处理均可直接使用仓库中的素材。

双渡口试守使用 `tools/prepare-ford-sprites.py` 生成木桥和七帧闸门图集。石座和转轴逐帧对齐，路标转向北桥或南桥。两座桥按河道实际坐标摆放。

`tools/prepare-assets.py` 从管线保留的原图去除纯色背景、裁切并缩放；地面纹理取中心并融合对边，制成可平铺图片。若资源包因地面图不适用精灵抠图判据而失败，脚本读取失败目录里保留的原图；不重发已生成的图片。正式游戏加载 `assets/` 的处理结果，原图和处理结果分开保存。

行走与攻击动画由 `motion-recipe.json` 规划，以参考图及对应角色或建筑图生成；原始 2×2 动作图、实际提示词与调用记录位于 `generated/kingdom-motion/pack/v1/`。运行 `python3 prototypes/kingdom-defense/tools/prepare-motion.py` 从原图抠除背景、等画布切分为每组四帧并保存到 `assets/animation/`；游戏从配置读取帧序列。

兵营和士兵由 `kingdom-new-units-recipe.json` 生成，原图、提示词和调用记录位于 `generated/kingdom-new-units/pack/v1/`。士兵行走、攻击、受击和倒下，以及三种敌人的攻击、受击和倒下由 `kingdom-combat-motion-recipe.json` 规划：首次生成失败现场保留在 `generated/kingdom-combat-motion/failed-2026-11-23T06-55-01-748Z/`，其中已生成的原图与调用记录继续复用；其余五组由 `kingdom-combat-motion-remaining-recipe.json` 补生成，记录在 `generated/kingdom-combat-motion-remaining/pack/v1/`。运行 `python3 prototypes/kingdom-defense/tools/prepare-combat-motion.py` 可重新切分；哥布林和兽人的攻击帧额外保留越过分格的武器尖端。文件存在与逐帧对照不能代替游戏内动画验收。

三塔的四方向攻击帧由 `kingdom-tower-directions-recipe.json` 生成，原图、提示词和调用记录位于 `generated/kingdom-tower-directions/pack/v1/`。运行 `python3 prototypes/kingdom-defense/tools/prepare-tower-directions.py` 切分为四方向各四帧；实际画面方向、帧边界和播放质量尚待游戏内验收。

弩炮塔、喷火塔复用现有火炮塔的石材塔座。运行 `python3 prototypes/kingdom-defense/tools/prepare-specialist-towers.py` 可重新制作各塔的菜单图和四方向各四张 192×192 动作帧。弩炮的弓弦、弩矢和滑轨随发射与复位改变，喷火的喷口和火舌随点火与收束改变。两组帧共用同一个塔底锚点，浏览器在进入对应解锁关卡时加载。

场景补充参考 `battle-reference-v2.png`，以 `scene-details-v2-recipe.json` 和 `bridge-crossing-v2-recipe.json` 通过项目生图服务生成民居、灌木、岩石、水塘、草垛及溪流木桥；原图、实际提示词及调用记录分别保存在 `generated/kingdom-scene-details-v2/pack/v1/` 和 `generated/kingdom-bridge-v2/pack/v1/`。运行 `python3 prototypes/kingdom-defense/tools/prepare-scene-details-v2.py` 将独立素材去背景后放入游戏。装饰不参与阻挡、经济或寻路；木桥与第一关已有路线对齐。

游戏内界面参考 `battle-reference-v2.png`，以 `ui-kit-v2-recipe.json` 生成木质青铜按钮、提示木牌和羊皮纸结算板。原图、提示词及调用记录保存在 `generated/kingdom-ui-kit-v2/pack/v1/`；运行 `python3 prototypes/kingdom-defense/tools/prepare-ui-kit-v2.py` 可去背景并输出游戏所用素材。界面图标和文字由画布绘制，以适应不同手机尺寸。

城堡损坏状态参考原城堡和 `battle-reference-v2.png` 生成。初版记录保存在 `generated/kingdom-castle-damage-v1/`；现用版本以 `castle-damage-v2-recipe.json` 强化缺口、裂缝和坍塌轮廓，生成原图、实际提示词及调用记录位于 `generated/kingdom-castle-damage-v2/pack/v1/`。`tools/prepare-castle-damage.py` 使用统一裁切区域制作四个对齐状态。生命值大于 75% 为完整，大于 50% 且不超过 75% 为轻损，大于 25% 且不超过 50% 为中损，25% 及以下为严重损坏。

城堡加工脚本在轻损图上补了左侧垛口缺角和墙裂。四级损坏图共用三张透明受击帧，运行时按门前接触点叠加闪光、碎石和余尘。四级城堡与三个受击阶段使用同一画布和碰撞锚点。

运行 `python3 prototypes/kingdom-defense/tools/prepare-unit-views.py` 可用已有角色原图生成敌情面板的三张 72×64 近像，以及士兵和三类敌人的四张 192×192 静止图。静止图沿用原图比例，以行走帧的轮廓高度为基准，将脚底对齐到统一位置。运行时加载这七张图来显示近像和静止姿态，原图保留作为制作素材。

运行 `python3 prototypes/kingdom-defense/tools/prepare-upgrade-standards.py` 可重新绘制四面青铜边升级旗。它们在同一张 256×64 PNG 中排列，按建筑类型使用箭、炮弹、水晶与盾牌图案。升级旗位于已建建筑的地基内，塔的四方向动画继续使用已有帧序列。

`python3 prototypes/kingdom-defense/tools/prepare-highland-pass.py` 生成「暮影山道」画面样板。地形图使用手工布置的岩层和现有草地、树木、岩石素材。角色图集从士兵、掠夺者和重甲兽人的 51 张原始姿态帧调色而成，沿用逐帧脚底锚点和播放速度。炮击和冰霜命中各使用四张透明帧，建筑升级组件与原建筑的四方向攻击帧叠加。四张新图按关加载。

`python3 prototypes/kingdom-defense/tools/prepare-campaign-scenes.py` 为石门隘口、双渡口和王城守卫分别绘制岩层、河道和城墙地形，使用现有树木、岩石和地表纹理。三张 1200×840 的透明地形图分别随本关加载。道路、地基和城门坐标来自关卡配置，后三关共享角色及命中帧图集。

第 10、12、15 关的候选地表 `ground-fortress.png`、`ground-canyon.png`、`ground-wall.png` 由 `tools/prepare-release-ground.py` 基于现有 `assets/ground-valley.png` 灰度调色并混合生成，保留原纹理和平铺边缘。原始地表的来源追溯见本文件开头及 `prepare-assets.py`；调色不改变原素材的许可状态。新文件只是主题候选，非独立创作的最终背景。

第 10 关的残墙候选使用项目生图管线生成：配方为 `fortress-ruin-candidate-recipe.json`，参考图为 `battle-reference-v2.png`，原图、实际提示词和单次调用记录保存在 `generated/kingdom-fortress-ruin-candidate-v1/pack/v1/`。运行 `python3 tools/prepare-fortress-ruin.py` 抠底生成 `assets/fortress-ruin-v1.png`。这是待验收的场景候选，生成记录本身不证明素材发布许可。

两名首领的候选帧由 `tools/prepare-boss-variants.py` 对已有 `assets/animation/brute-*` 逐帧调色并添加细描边生成，保留帧画布及脚底边界：攻城督军偏橙，王城统帅偏紫；各有 idle 及行走、攻击、受击、死亡帧。配置中的 `visualSprite` 仅选择绘制资源，实际战斗 sprite、碰撞与属性仍使用原有重甲逻辑。原帧的生成与来源记录见上文，调色不会改变原素材许可状态；候选仍复用相同轮廓与动作，不能称为独立创作的最终首领动画。
首领敌情头像也由同一脚本对 `portrait-brute.png` 按两种候选色调加工生成，随对应章节加载；来源、许可和候选限制与上述首领动作帧相同。

重甲攻击第 4 帧的左侧混入了相邻动作的武器碎片；`prepare-combat-motion.py` 现在在提取该帧时清除画布左侧残片区域，并重新生成普通重甲及两名首领候选使用的对应帧。原始生成图与账本保留不变，处理后素材的最新追溯见 `evidence/release-boss-upstream-clean-2026-12-02.json`。
哥布林攻击第 4 帧同样混入相邻帧碎片；提取脚本已对该帧执行同类清理，原图和调用记录保留。最新上游重建记录见 `evidence/release-upstream-goblin-clean-2026-12-02.json`。

2026-12-02：攻城督军独立候选来源、提示词、账本、预览与运行帧处理见 `evidence/siege-warlord-generation-2026-12-02.md`；当前第 10 关使用 `siegeunique` 候选。王城统帅独立静态图和动作图位于 `generated/kingdom-royal-concept-v1/` 与 `generated/kingdom-royal-actions-candidate-v1/`，动作图有跨格武器，尚未接入。第 12/15 关场景物件使用 `release-scene-props-v1-recipe.json` 生成，原图和账本位于 `generated/kingdom-release-scene-props-v1/`，运行 `python3 tools/prepare-release-scene-props.py` 去底。三关新物件均为候选，不代表完整主题、真机或发布许可验收。

王城统帅候选现使用 `royal-attack-v2-recipe.json` 生成的带间距攻击图及既有行走、受击、死亡原图，经 `tools/prepare-royal-runtime.py` 切帧接入 `royalunique`。长短武器在不同动作间不一致，且动作连贯性、真机与发布许可仍需核验；此前“尚未接入”是旧状态。

王城统帅攻击动作更新为 `royal-attack-v3-recipe.json` 生成的长柄斧图；第三帧越界部分由 `tools/prepare-royal-runtime.py` 特殊提取并清除邻格碎片。静态切换对照与验证限制见 `evidence/release-art-gap.md`。此前短柄斧及对应素材状态是历史记录。
