# 微信小游戏体验工程

从仓库根目录执行 `node prototypes/kingdom-defense/wechat/build.mjs`，生成 `prototypes/kingdom-defense/dist-wechat/`。该目录包含小游戏入口、配置和素材分包；核心塔防规则、关卡、画布界面均从现有游戏构建，不另外维护一份玩法实现。

在微信开发者工具中导入生成目录，使用测试号进行体验；正式发布需自行配置小游戏账号的 AppID，并核对平台及主管部门的最新要求。生成目录是体验工程，不代表可以发布。

小游戏固定横屏，并根据设备安全区与微信胶囊位置布置控件。构建时复用已导入工程的 AppID 和调试设置。

依据微信官方文档，普通分包的主包不超过 4 MB，全部代码包不超过 30 MB。当前脚本将运行素材放在 `resources/` 分包，并从包中排除以前构建遗留的未引用 PNG。分包加载完成后启动游戏，失败时可点击画布重试。正式包体积以开发者工具的打包结果为准。

`node prototypes/kingdom-defense/tests/wechat-platform.test.mjs` 检查触摸、视口、音效接口、前后台切换和本地存储的适配。打包后运行 `node prototypes/kingdom-defense/tests/wechat-bundle.test.mjs`，使用模拟微信 API 检查分包失败重试、触摸建塔和切换到第五关。

高级关体验包沿用正式战役入口。对照同一场战斗时，微信启动参数或网页查询参数 `feedback=classic` 使用强化前的攻击表现，保留战场标记与穿甲火花。`feedback=off` 同时关闭战场标记和穿甲火花。默认使用「弹道与命中」。

本机保存关卡解锁及通关记录，重新进入时从该关第一波开始。高级关版本的安卓和 iOS 微信真机检查及八人试玩仍待进行。
