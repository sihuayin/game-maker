# 微信小游戏体验工程

从仓库根目录执行 `node prototypes/kingdom-defense/wechat/build.mjs`，生成 `prototypes/kingdom-defense/dist-wechat/`。该目录包含小游戏入口、配置和素材分包；核心塔防规则、关卡、画布界面均从现有游戏构建，不另外维护一份玩法实现。

在微信开发者工具中导入生成目录，使用测试号进行体验；正式发布需自行配置小游戏账号的 AppID，并核对平台及主管部门的最新要求。生成目录是体验工程，不代表可以发布。

小游戏固定横屏，并根据设备安全区与微信胶囊位置布置控件。构建时复用已导入工程的 AppID 和调试设置。

依据微信官方文档，普通分包的主包不超过 4 MB，全部代码包不超过 30 MB。当前脚本将运行素材放在 `resources/` 分包，并从包中排除以前构建遗留的未引用 PNG。分包加载完成后启动游戏，失败时可点击画布重试。正式包体积以开发者工具的打包结果为准。

`node prototypes/kingdom-defense/tests/wechat-platform.test.mjs` 检查触摸、视口、音效接口、前后台切换和本地存储的适配。打包后运行 `node prototypes/kingdom-defense/tests/wechat-bundle.test.mjs`，使用模拟微信 API 检查分包失败重试、触摸建塔和切换到第五关。

高级关体验包沿用正式战役入口。对照同一场战斗时，微信启动参数或网页查询参数 `feedback=classic` 使用强化前的攻击表现，保留战场标记与穿甲火花。`feedback=off` 同时关闭战场标记和穿甲火花。默认使用「弹道与命中」。

本机保存关卡解锁及通关记录，重新进入时从该关第一波开始。高级关版本的安卓和 iOS 微信真机检查及八人试玩仍待进行。

## 复玩激励视频试验

默认构建关闭广告。准备做小流量试验时，在构建进程设置 `KINGDOM_REWARDED_AD_UNIT_ID` 为该小游戏的激励视频广告位 ID，再运行 `node prototypes/kingdom-defense/wechat/build.mjs`。无此环境变量时生成对照包。广告计划需有对应小游戏的流量主和激励视频广告位。 [微信激励视频文档](https://developers.weixin.qq.com/minigame/dev/api/ad/wx.createRewardedVideoAd.html)

玩家在双渡口试守结算后主动重试、改守另一座桥或选择挑战末波，才进入可选视频准备页。「开战」是主按钮，「看视频带战令」是可选动作。完整观看后在本局道具槽携带一枚现有战令，按设备本地日期每日限领一次。关闭、加载失败或超时后仍可开战。使用模拟微信 API 回归实际构建；上线试验前用正式广告位在微信真机验证展示、关闭和回游戏。
