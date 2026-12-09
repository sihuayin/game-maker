# 王城统帅连续实战与微信真机核验

核验范围为当前工作区的 `royalunique` 长柄斧候选。本次未取得连续实战动画或微信真机运行证据，因此均不能判为通过。

- 浏览器隔离入口的本地 HTTP 服务可访问（HTTP 200），但浏览器运行环境返回“没有可用浏览器”；按连接排查检查可用浏览器列表为空，故本次没有打开游戏、没有实际观察动作切换或混战画面。
- 机器安装了微信开发者工具和微信，但未发现 `adb` 命令；USB 设备列表未发现名称包含 iPhone、iPad、Android、Pixel 或 Samsung 的设备。`xcrun xctrace list devices` 不能运行，因为该系统未提供 `xctrace`。这些结果不证明无线设备绝对不存在，但本次没有连接或操作到 Android/iOS 设备，未进行真机测试。
- `node --test tests/building-placement.test.mjs tests/wechat-chapters-build.test.mjs tests/wechat-bundle.test.mjs` 三项通过。覆盖动作帧在模拟上下文的绘制选择、章节资源以及微信模拟环境的部分流程，不覆盖首领实战动画的观感或真机。
- `python3 tests/siege-unique-assets.test.py royal` 通过 17 张帧的尺寸、透明、最低非透明行和相邻帧不同的检查。最低非透明行不是脚底实际接触点，检查无法证明脚底不滑动。
- `royal-transition-check-2026-12-02.gif` 由已有 PNG 人为按行走四帧、攻击四帧、行走首帧拼成，约 167 毫秒每帧；它仅供复核素材，并非游戏实战录像，本次未据此声称观感通过。原过渡拼图和处理过程见 `release-art-gap.md`。

待具备浏览器后，在第 15 关实际观察行走→攻击→行走、受击、死亡、双向朝向和密集混战；记录脚底接触、武器完整性、尺寸跳变和遮挡。另在 Android 与 iOS 微信中运行同一构建并留证；如须设备登录或扫码，应由设备持有人完成。
