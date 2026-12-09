# 微信点地基为何没有打开建造菜单

Labels: wayfinder:task
Type: task
Status: closed
Owner: codex
Blocked by: 无
Parent: [《王国边境》微信试玩前打磨](../map.md)
Priority: P0

## Question

在微信开发者工具普通编译进入王城后，点地基未弹菜单。模拟微信 API 与浏览器画布测试能触发建造。用相同版本和操作复现，确认是模拟器输入传递、画布坐标与安全区、地基命中区，还是游戏当时的状态拦住操作。[当前验收记录](../../../prototypes/kingdom-defense/验收状态.md#高级关策略与战场反馈2026-11-26)

用已解锁的正式战役，再测全图与近景的空地基和已建塔。记录机型配置、倍速、界面状态、触点、实际命中的对象及是否打开面板。有安卓或 iOS 真机时用同一操作交叉核对。关闭依据是一套可复现的步骤和有证据的故障位置，供小屏交互票决定改输入适配、命中区还是面板布局。

## 诊断记录

- 已推送基线为 `f25d30a`。历史现场是微信开发者工具 2.02.2609250、iPhone 12/13 Pro 横屏模拟器、普通编译进入王城、1× 第一波自动开战后，点战场中部地基未打开菜单。历史记录没有触摸事件和映射坐标。[现场记录](../../../prototypes/kingdom-defense/验收状态.md#高级关策略与战场反馈2026-11-26)
- `node --test prototypes/kingdom-defense/tests/wechat-platform.test.mjs prototypes/kingdom-defense/tests/wechat-bundle.test.mjs` 两项通过。模拟微信 API 能把触摸交给小游戏画布并建塔。 `node --test prototypes/kingdom-defense/tests/mobile-interaction.test.mjs` 通过，覆盖横屏触控、建塔与五关通关。
- 本次连到开发者工具窗口时多次超时，从访达打开应用后仍超时。CLI 返回服务端口关闭。

### 下次现场复现

1. 普通编译进入正式王城，保持 iPhone 12/13 Pro 模拟设置、横屏 1×，在无弹窗时点战场中部一个带加号的空地基。记录开波前和第一波交战中各点一次的结果。
2. 若地基无反应，马上点「全图／近景」或「暂停」，记录同一画布的按钮是否响应。若能打开建造菜单，建一座塔后关闭菜单，再点同一地基上的已建塔，记录是否出现升级面板。
3. 仍能复现时，在小游戏运行时记下原始触摸阶段、触点与画布坐标、界面命中和地基命中结果。用相同操作在另一镜头复测。真机结果按运行环境记录。

### 王城专项回放

从当前体验包以及 `f25d30a` 干净构建分别运行[专项探针](../probes/royal-touch.mjs)。模拟 844×390 横屏和刘海安全边距，使用正式王城入口。全图和近景均可在开波前或第一波交战中点空地基、建箭塔、再点塔身打开升级菜单。按历史截图换算的近景触点约为 `(388, 158)`，开波前后均选中同一空地基。历史点击的实际触摸事件仍待现场采集。

另有一处可以定位的全图问题。王城北侧箭塔的上段触点约为屏幕 `(361.1, 44.7)`，换算后为地图 `(372.0, -13.5)`。这个位置没有命中画布控件，建筑判定会返回正确的地基，但地图边界检查在建筑判定前直接返回，因此升级菜单没有打开。在探针内存副本中只去掉这条检查，同一点即能打开升级菜单。[建筑和地基的点击入口](../../../prototypes/kingdom-defense/game.js#L1852)

从仓库根目录运行以下命令。默认读取已经生成的微信包。也可将另一份 `game.js` 的路径作为参数传入。

```sh
node .scratch/kingdom-defense-playtest-polish-wayfinding/probes/royal-touch.mjs
node .scratch/kingdom-defense-playtest-polish-wayfinding/probes/royal-touch.mjs --verify-tower-edge
node .scratch/kingdom-defense-playtest-polish-wayfinding/probes/royal-touch.mjs --verify-tower-edge --diagnostic-skip-map-bounds
```

第二条在现版稳定失败，第三条只在诊断副本中验证原因。开发者工具的自动交互连接超时，独立打开其内部运行页面也未成功。

## Answer

按用户授权，以已复现的结果结束首轮诊断。小屏交互原型优先验证边缘已建塔的可点击范围。确认画布控件优先响应、可见塔身可选中对应建筑、地图外空白不会选中空地基。正式实施可用探针的失败用例做回归。[小屏横屏怎样让建造、升级和拨闸都好点](02-landscape-ui.md)

历史空地基异常在现有微信包回放里未复现，现场根因仍待确认。下一版在正式王城做同场点按对照。空地基和画布按钮均无响应时先采集微信触摸事件，只有空地基无响应时再看触点映射和命中对象。将结果随构建记录，出现可复现异常时按实际故障位置继续处理。[同一体验版的真人与真机试玩说明了什么](05-playtest-evidence.md)
