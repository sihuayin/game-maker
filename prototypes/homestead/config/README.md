# 试玩配置

独立试玩页面启动时读取 `manifest.json` 及其引用的 `towers.json`、`enemies.json`、`levels.json`、`themes.json`，修改后刷新页面并开始新一局生效。`game.json` 保留为拆分前的原始配置备份，不再由试玩页面读取。清单版本当前为 1，文件名须为本目录下的 JSON 文件。Tiled 地图在 `../maps/`，每个关卡的 `map` 引用对应 JSON。当前地图导入器支持宽 2–40 格、高 2–30 格，每格支持 32–120 像素的正方形瓦片；主题由 `themes.json` 配置；地图布局、路径、障碍和建塔格由 Tiled JSON 表达。

- `towers`：以唯一 ID 为键，`name`、`cost`、`icon` 决定菜单名称、建造价格和图片。复制一个塔对象并换 ID 即可增加使用现有攻击类型的塔。
- `levels`（塔下）：数组第一项为初始等级，后续项的 `upgradeCost` 是升至该等级的价格。每级可独立配置 `range`（像素）、`damage`、`interval`（秒）、`color`、`base` 和 `barrel`（`assets/` 内不含扩展名的 PNG 名称）、`canAttackObstacles`、`projectileSpeed`（像素／秒）与 `projectileLifetime`（秒）。升级后显示相应图片和等级标记。
- `attack` 支持 `single`、`splash`、`slow`。范围攻击需 `splashRadius`（像素）；减速攻击需 `slowDuration`（秒）和 `slowFactor`（速度乘数，0 到 1）。新增攻击算法仍需开发，新增这些类型的塔不需要改代码。
- 每个塔等级可选 `targetMode`：`first`（路径进度最靠前，默认）、`strongest`（当前生命值最高）、`fastest`（基础移动速度最快）；分数相同时保持原顺序，玩家手动指定且在射程内的目标始终优先。
- `single` 或 `splash` 等级可配置 `"slowEffect": {"duration": 2, "factor": 0.5}`，命中时附加 2 秒减速至 50% 速度；范围攻击会对范围内每个被命中的怪物施加。`duration` 必须大于 0，`factor` 大于 0 且不超过 1。`slow` 类型继续使用原有 `slowDuration` 和 `slowFactor`，不能同时配置 `slowEffect`。重复减速沿用更慢速度和更长持续时间。
- 建造菜单会根据当前金币和塔的 `attack`、`canAttackObstacles` 显示可选塔的定位；选中已有塔时，提示根据等级配置展示伤害、范围或减速时间的变化和升级价格。
- `enemies`：以唯一 ID 配置 `name`、`sprite`（PNG 名称）、`hp`、`speed`（像素／秒）、`reward`、`homeDamage`（抵达家园时损失的生命，正整数；省略时为 1）。
- 怪物可选 `damageReduction`（伤害减免比例，取值大于等于 0 且小于 1；省略为 0）。例如 `0.25` 表示每次受到塔伤害的 75%；单体、范围及减速攻击均适用，减速效果本身不受影响，障碍不受该字段影响。
- 怪物可选 `slowResistance`（减速强度抗性，0 到 1，默认 0）：`0.5` 将减速幅度减半，`1` 免疫减速；不改变伤害或减速持续时间。例如原速度乘数为 `0.4` 时，抗性 `0.5` 后实际乘数为 `0.7`。
- 根级 `levels`：顺序决定关卡顺序；`id`、可选 `name`（覆盖地图标题）、`map`、`initialCoins`、`initialLives`（正整数）、`hpMultiplier`、`spawnInterval`（秒）、`waveReward` 和 `waves` 决定关卡。波次支持有序怪物 ID 数组或分组对象。

关卡可选 `killRewardMultiplier` 调整该关击杀怪物所得金币，省略时为 1；每次击杀分别乘以倍率并四舍五入到整数。数值必须为非负数，可设为 0。清障奖励和波次奖励不受影响。

每关可配置 `"countdown": {"enabled": true, "firstWaveSeconds": 30, "betweenWavesSeconds": 20}`：首次进入关卡后等待 30 秒，非最后一波结束后等待 20 秒，归零自动开始下一波；玩家可随时点击波次按钮提前开始。秒数允许为 0，自动立即开始；`enabled: false` 或省略整个配置时改为手动开始。倒计时使用现实时间，不随战斗倍速变化；页面隐藏时暂停，回到页面继续。重新挑战或进入下一关会按对应配置重新计时。

每关可选配置 `ui`：`waveIcon` 是开始波次按钮的图标文字，`battleLabel` 是战斗中的按钮文字，`buildHint` 是进入关卡后的操作提示。省略字段时使用默认值；其他即时提示（例如建造成功、金币不足）由游戏事件产生。刷新页面并重新开始关卡后生效。

配置错误会在开始界面显示诊断。素材文件必须放在 `assets/`，图标使用 `assets/名称.png`。正式共享运行时及其冻结契约没有采用此试玩配置。

波次可以使用原来的怪物 ID 数组，或使用对象格式 `{"reward": 35, "groups": [{"enemy": "rabbit", "count": 3, "interval": 1, "after": 2}]}`：每组指定怪物、数量、组内间隔和该组结束至下一组的等待时间（秒）；最后一组的 `after` 不影响结算。对象格式的 `reward` 是该波结束奖励。

后续关卡可在 `enemies.json` 中新增唯一 ID 的动物，提供独立 `sprite` 和可选行走帧，在 `levels.json` 的各波 `groups` 中组合动物并调整 `count`、`interval`、`after`；用怪物的 `hp`、`damageReduction` 和关卡的 `hpMultiplier` 分别控制基础生命、防御和整关生命倍率。若同一种动物在后续关需要不同防御，可配置一个新 ID 的强化变种并引用相同或独立素材。难度应结合塔伤害、金币和奖励试玩调试；这里不自动按关卡序号叠加强度，也不预先改变现有关卡。

旧配置迁移：`node prototypes/homestead/tools/migrate-config.mjs prototypes/homestead/config/game.json /tmp/homestead-config-migrated`。目标目录必须不存在；脚本先校验旧配置，保留原文件，生成拆分文件与清单。将生成文件用于试玩时，请先备份当前配置。

`themes.json` 中每个主题指定瓦片集 `tileAtlas`、源地面 `ground`、源道路 `paving` 以及 `objects.tree`、`objects.rock` 素材名列表；素材是 `assets/` 下不含扩展名的 PNG 名称。Tiled 地图的 `theme` 属性引用主题 ID。新增主题可复制现有主题并替换素材，路径和碰撞仍由地图图层定义。

主题可选 `goal`，指定路径终点守护目标的 PNG 素材名；受击红闪使用同一张图片。省略时保持旧版 `home.png`。素材必须位于 `assets/` 并在启动前存在；星际验证版现使用独立的能源核心素材。

试玩根据 Tiled 地面和道路图层的 GID 绘制主题瓦片集。当前支持多个内嵌或外部 `.tsj`／`.tsx` 矩形图集瓦片集、支持 Tiled 正交地图的水平、垂直及对角翻转组合；瓦片集尺寸与地图声明需一致。森林和冰雪瓦片集由已有源素材切分，生成方法见 `tools/build-playable-tilesets.py`。

为兼容旧版 16 瓦片地图，主题可选配 `legacyTileAtlas`；新地图使用 `tileAtlas`。地图的瓦片集布局必须与对应素材一致。

家园的受损外观按当前生命占初始生命的比例切换：不超过 60% 显示受损，不超过 30% 显示更严重的残损。

可重复的配置扩展示例：运行 `python3 prototypes/homestead/tools/create-config-demo.py /tmp/homestead-config-demo`，再按输出启动副本。示例增加 20×12、每格 90 像素的 Tiled 地图、松果炮（三级、优先攻击生命最高目标、单体伤害附加减速）、银狐（伤害减免和减速抗性）及分组波次；原试玩配置不会被修改，目标目录必须不存在。示例复用已有素材，并非新增的正式美术资源。

地图图层、对象和道路绘制方法见 [Tiled 地图编辑说明](../maps/README.md)。

主题可用可选 `tilesets` 按瓦片集名称覆盖额外图集素材；未覆盖时读取地图中的 `../assets/名称.png`。首个瓦片集仍由 `tileAtlas` 指定。

修改配置或地图后，可在项目根目录运行 `node prototypes/homestead/tools/check-config.mjs`，检查清单、塔、怪物、关卡、主题、引用的 PNG 和所有关卡地图。检查独立副本可使用 `node prototypes/homestead/tools/check-config.mjs --root /绝对路径`。该工具检查 PNG 签名和图集尺寸，不替代浏览器解码、玩法或通关验收。

怪物可选配置 `walk`，例如 `"walk": {"frames": ["rabbit-walk-1", "rabbit-walk-2"], "fps": 6}`。帧为 `assets/` 下不含扩展名的 PNG，按顺序循环；减速时同步放慢，受伤红闪与死亡效果使用当前帧。省略 `walk` 时保留单图的原有移动动效。`fps` 必须大于 0 且不超过 60，所有图片须存在。

怪物 `sprite` 和 `walk.frames` 默认绘制为朝右；沿路径向左行走时游戏会水平翻转，竖直移动时保持上一次水平朝向。受伤和死亡显示沿用该方向。
