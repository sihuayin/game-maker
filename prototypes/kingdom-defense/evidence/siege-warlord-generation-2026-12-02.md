# 攻城督军独立美术候选

2026-12-02：项目配置的生图服务模型列表只读探测返回 HTTP 200，所配置模型出现在列表。随后以项目 `packAssets` 生成一张独立静态形象、一张四格行走图、三张四格攻击/受击/死亡动作图。每份素材包的配方、原图、实际提示词及调用账本保留在 `art/`；三份账本分别记录 1、1、3 次调用，均每项 1 次尝试。曾超时的历史尝试是否计费仍未知。服务成功不说明此前超时的确切原因。

| 内容 | 配方 | 原始生成记录 |
| --- | --- | --- |
| 静态 | `art/siege-concept-v3-recipe.json` | `art/generated/kingdom-siege-concept-v3/pack/v1/` |
| 行走 | `art/siege-walk-candidate-v1-recipe.json` | `art/generated/kingdom-siege-walk-candidate-v1/pack/v1/` |
| 攻击、受击、死亡 | `art/siege-actions-candidate-v1-recipe.json` | `art/generated/kingdom-siege-actions-candidate-v1/pack/v1/` |

`tools/prepare-siege-concept-preview.py` 将原图按固定 2×2 格子提取，按颜色阈值去底并缩放成 256×256 预览帧，生成在 `evidence/siege-warlord-preview/`，包含四类 GIF 与拼图；它只供审查，不进入运行素材。静态构图使用角盔、红色大肩甲、重锤，与旧重甲调色版本明显不同。原图偏正面而不是严格向右；四帧行走动作幅度较小；受击帧含图形符号，武器、姿态和脚底需逐帧复核。切帧、缩放、去底本身不保证动作连贯、角色等尺度或脚底锚点正确。

目前未接入游戏，未进行实际播放、混战、方向镜像、游戏尺寸或微信真机检查；两名首领中仅生成攻城督军候选。参考图来源及生成服务适用的发行权利仍需核实，此记录不是授权证明。08 票继续 open。

## 游戏候选接入

后续使用 `tools/prepare-siege-runtime.py` 将四格图提取为 17 张 `siegeunique` 帧，并按透明轮廓最低像素对齐到第 176 行；闲置帧取行走首帧，敌情头像由该帧缩制。第 10 关首领配置改用新资源，绘制使用独立脚底锚点；战斗属性、寻路、碰撞与动作时序沿用原规则。`tests/siege-unique-assets.test.py` 检查 17 帧透明度、最低像素行与相邻帧差异；角色绘制、资源加载、分包、微信构建与模拟测试通过。

浏览器隔离入口查看了第 10 关混战静态样板和攻击首帧，红甲与普通重甲可区分；尚未以真实战斗逐帧观察连贯性，最低像素边界也不能证明每帧脚部接触位置完全正确。Android/iOS 微信真机未连接、未测试；许可仍待核查。素材仍是候选。
