# 首发素材权利决策与替换准备

## 用户的首发决定（2026-12-04）

用户知悉现有参考图出处、使用授权和历史生图服务条款尚未核实，接受继续使用现有素材进行首发准备；如果后续出现侵权问题，再予处理。该决定记录风险接受，不证明素材享有发行许可，也不改变已查明的授权状态。保留现有清单、来源线索和加工记录，以便后续定位、替换或处理权利问题；后续如取得权利证据，按证据更新台账。

范围为当前构建 229 张 PNG，具体文件及哈希见 `release-asset-inventory-traced-2026-12-03.json`。本文件是项目核查记录，不是法律意见或授权证明。

## 两张参考图

| 文件 | 本地查到的事实 | 仍需的证据 |
| --- | --- | --- |
| `art/style-reference.png` | 项目 `art/README.md` 称为用户提供的风格参考；当前 PNG 的常见作者、版权、软件、描述和日期 EXIF 字段为空 | 原始出处、权利人、取得方式，以及许可范围、有效期和作为生成输入的使用条件 |
| `art/battle-reference-v2.png` | 配方声明引用；当前 PNG 的同类 EXIF 字段为空 | 原始出处、权利人、取得方式及相应许可条件 |

元数据字段为空不代表无版权或可自由使用；配方声明引用也不能单独证明某次请求实际提交了该图。参考图与素材的现有链路见 `release-asset-upstream-map-2026-12-03.json`，是已知线索而非完整依赖。

## 生图服务

项目账本保存了生成目标、创建时间及请求元数据；本地已有记录表明配置端点非 OpenAI 官方 API 地址，账本中的 `openai` 是协议标签，不足以认定实际运营商。需要从对应账户或合同确定实际服务商、账单所对应的服务、生成日期适用的条款版本、输入与输出使用条件及商业发行限制。不要把账户密钥、支付信息或个人隐私复制进仓库；仅保存必要的公开条款链接、版本日期和经适当遮盖的权利证据。

## 决策与替换

1. 对每组生成素材，确认参考图的适用权利及服务商条款；核验通过才记录证据范围，条件不清或未取得时保持未核实。
2. 在来源、权利或条款无法取得且无法取得授权的情况下，按 `release-asset-replacement-scope-2026-12-03.json` 和具体依赖链逐组拟定替换；该文件是风险分组，不代表所有 229 项必然受同一问题影响。
3. 首先制作一组代表性核心战斗素材作为替换样板，并使用来源明确、许可适配小游戏发行的输入和生成服务；保存输入来源、权利、生成条款版本、加工脚本和哈希。未经确认的旧参考图不可作为授权证明，也不能用它们生成被称作权利已清的替代物。
4. 先在隔离构建验证风格、动作帧、尺寸、透明边界、锚点、加载和游戏表现，再替换其他受影响素材；重新导出清单和权利台账。实际发布及微信设备验收独立处理。

当前缺少参考图原始权利和第三方服务账户条款，无法确定最终替换范围或确认发行许可。真人和微信真机验证按用户决定暂缓。

## 公开授权替代素材线索（2026-12-03）

浏览器核查 [Kenney Tower Defense Kit](https://kenney.nl/assets/tower-defense-kit)：发布方页面标注 CC0、3D、160 项，版本 2.1 更新于 2024-09-16，主题为中世纪城堡塔防。[Creative Commons CC0 1.0 说明](https://creativecommons.org/publicdomain/zero/1.0/)称可复制、修改和分发，包括商业用途；其同时说明 CC0 不影响商标、专利或他人的其他权利，且说明页并非法律文本。

另查 [Tower Defense (Top-Down)](https://kenney.nl/assets/tower-defense-top-down)，发布方页面也标注 CC0、2D、300 项，但页面展示为俯视现代风格，和本游戏斜俯视中世纪画风不一致。上述是替代来源线索，不是现有 229 项素材的授权。3D 包可能适合作为后续独立渲染来源，但动作覆盖、风格、技术转换和具体文件来源尚未检查；未纳入正式构建。浏览器点击官方下载后等待下载事件超时，页面显示感谢下载，未取得可核验的本地包，不将其记作已下载或验收。

后续在发布方中世纪分类中查到 [Medieval RTS](https://kenney.nl/assets/medieval-rts)：页面标注 2D、CC0、120 项，标签包含地图和建筑，题材比现代塔防包更接近。页面截图未能加载完成，尚无法核实透视、细节、动画帧或与现有画风的兼容性；亦未取得或接入素材包。终端请求 Kenney 站点返回 HTTP 403，浏览器下载事件此前超时；保持来源候选状态，不将网站的素材许可推及现有素材。

随后从[第三方镜像固定版本](https://github.com/shorepine/kenney/tree/3694c6879e487c108f55677be7dd2ca75b07cc3b/2d/RTS%20Medieval/Structure)获取 23 张标为 RTS Medieval 的建筑 PNG，仅存于隔离目录，生成[对照图](../../../.scratch/kingdom-defense-release-art-preview/kenney-medieval-review/contact-sheet.png)及 [SHA-256 清单](../../../.scratch/kingdom-defense-release-art-preview/kenney-medieval-review/manifest.json)；解码及本地哈希检查通过。镜像 README 声称素材来自 Kenney 并为 CC0，但官方原包尚未取得，不能证明镜像文件与原包一致或将官方声明直接视为逐文件核验。对照图显示俯视简化几何建筑，风格与现有手绘斜俯视画面有明显差异，也未提供所需人物动作；暂不推荐作为正式替换。脚本 `.scratch/kingdom-defense-release-art-preview/review-kenney-medieval.py` 可重建该隔离检查。现有素材授权仍未核实。

继续核查 [Kenney Tower Defense](https://kenney.nl/assets/tower-defense)：发布方页面标注 2D、等距、CC0、230 项。第三方镜像中标为 Isometric Tower Defense 的八张样本两次下载不完整，取得六张并完成解码，保留[局部对照](../../../.scratch/kingdom-defense-release-art-preview/kenney-isometric-review/partial-sheet.png)及[哈希清单](../../../.scratch/kingdom-defense-release-art-preview/kenney-isometric-review/partial-manifest.json)。六张包含塔状结构和地形块，呈低多边形等距风格，与当前手绘画面差异明显，不能由此判断其余素材或动画；官方包与镜像文件是否对应仍未验证。剩余样本连接超时，未生成完整对照，未接入正式版。

角色动画另核查 [Liberated Pixel Cup 角色生成器项目](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator/tree/86a3719ee4a7e2e9fb27c7c152e29a741d3e930a)：项目说明这是多位作者贡献的角色部件，逐部件可能使用 CC0、OGA-BY、CC-BY、CC-BY-SA 或 GPL 等不同许可，并提供按选用部件生成署名清单的功能。查阅固定版本的 `CREDITS.csv` 开头可见男性角色基础行走及挥砍帧分别列有 OGA-BY 3.0、CC-BY-SA 3.0 和 GPL 3.0 的许可标识及多位作者；这不是成套角色的完整许可判断，选用服饰、武器和其他动作须逐项核对各自授权及来源，并按所选许可履行署名等要求。

该项目可能为战斗角色提供更明确的来源和动作基础，但采用像素风格，与现有手绘画风未比较；死亡、受击、双向及首领动作覆盖也尚未确认。完整 `CREDITS.csv` 下载在本环境超时，尚未选择部件、保存完整对应清单或接入游戏。上述候选不会为现有游戏素材补足发行授权。

## 官方塔防素材包复试

网络代理开启后通过 [Kenney 官方塔防页面](https://kenney.nl/assets/tower-defense)的下载流程取得压缩包，隔离副本为 `.scratch/kingdom-defense-release-art-preview/kenney-official-tower-defense/kenney_tower-defense.zip`，SHA-256 为 `d8be3863c1750828ebd97c16afe9e1341c096241f6581c7311b0442127ba05da`。压缩包完整性检查通过；包内 `License.txt` 标明 Kenney 的 CC0，可用于个人及商业项目，署名非强制。此结论仅针对该官方包，不扩展到游戏已有素材。

包内 `PNG/` 下有 229 张文件：165 张三种颜色的塔体模块、40 张地形和 24 张装饰。[灰色塔体对照](../../../.scratch/kingdom-defense-release-art-preview/kenney-official-tower-defense/grey-towers.png)及官方包内 `Sample.png` 显示低多边形模块化风格；所列文件未见人物战斗帧，不能单独解决角色动画，画风也不适合直接替换。暂未接入正式版。

使用 `compare-kenney-official.py` 将此前 8 张第三方镜像样本与官方包 229 张 PNG 比较：字节和同尺寸 RGBA 像素均无完全匹配；未比较变形、裁切或缩放，不能据此判定是否存在派生关系。结果保存在 `comparison.json`。LPC 固定版本的完整署名清单再次下载超时，尚未取得可核验的完整文件。
