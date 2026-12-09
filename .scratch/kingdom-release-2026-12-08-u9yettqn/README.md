# 面向兴趣的游戏：微信发布准备（2026-12-08）

当前状态：源码已同步至微信工程，独立发布候选已保存，平台预览打包成功。尚未上传开发者版本、提交版本审核或发布。微信后台当前显示「小游戏备案：平台审核中」。

## 工程与候选

- 游戏名称：面向兴趣的游戏。
- 正式小游戏 AppID：wxb1a75a571407fa42。
- 当前微信工程：`/Volumes/shy/some-projects/game-maker/prototypes/kingdom-defense/dist-wechat`。
- 独立候选：`/Volumes/shy/some-projects/game-maker/.scratch/kingdom-release-2026-12-08-u9yettqn/build`。
- 构建清单：`/Volumes/shy/some-projects/game-maker/.scratch/kingdom-release-2026-12-08-u9yettqn/manifest.json`，包含源码与生成文件 SHA-256；候选运行文件与当前微信工程逐文件一致。
- 生成包 game.js SHA-256：`e700cf623e82d38cb24e6d028cf0457a81fd2556186346043b273cce12bc2d28`。
- 已启用微信工程 `setting.minified=true`，保留现有 AppID 及其他工程设置。

## 当前发布内容

十五关单机塔防。首次进入第一关，后续继续上次关卡并从该关第一波布防，保留解锁与成绩。接入发送给朋友与兼容环境中的朋友圈分享，标题采用当前游戏名。音效与旋律采用共享分包内的原生 WAV 播放。首发广告关闭，不包含付费商品的接入。

当前每波出怪数量保持原配置：66波、701名敌人。当前配置的15关连续通关、48种随机塔组合及第8/15关8组补充检查通过；第5关末波密集及部分终关样本余量小的观察继续保留，未在发布准备中临时调整数值。

## 检查结果

- wechat-platform、wechat-bundle、wechat-chapters-build、wechat-no-ads-build、campaign-save-migration 均通过。
- 生成包语法、改动空白检查通过。
- 微信开发者工具重新编译/运行后，error 与 kingdom-audio 日志过滤无匹配。
- 用户于2026-12-08明确确认：新包在 iPhone 上音效和音乐正常。此确认仅覆盖反馈的声音问题，具体设备版本及完整跨设备验收未记录。
- 平台预览打包成功，二维码位于 `/Users/sihuayin/.codex/visualizations/2026/12/08/01a25407-ee8f-7062-b678-eac098f9937d/wechat-release-preview-20261208.jpg`；预览不等于上传体验版、提审或发布。

## 实际平台预览包体

|包|字节|
|---|---:|
|主包|377,466|
|共享资源|8,446,731|
|第一章|1,936,465|
|第二章|1,302,540|
|第三章|1,684,153|
|总计|13,747,355|

平台结果：`/Volumes/shy/some-projects/game-maker/.scratch/kingdom-release-2026-12-08-u9yettqn/wechat-preview-result.json`。独立干净构建的原始未压缩总计13,838,436字节，详见 `/Volumes/shy/some-projects/game-maker/.scratch/kingdom-release-2026-12-08-u9yettqn/size.json`；两个数字分别属于不同测量方式。

## 提交资料

版本说明草稿：完善微信小游戏分享入口与当前游戏名称展示；修复 iPhone 音效和音乐播放，支持静音切换及前后台恢复；确认首次从第一关开始、之后继续已有进度；保留十五关战役、单机存档及无广告配置。

审核路径：首次启动进入第一关，按引导点击地基建塔；建成首塔后可提前开波或等待倒计时。后续在选关中访问已解锁关卡；第三关后可体验王国支援，双渡口可调整路线。顶部提供音效、暂停、倍速和视野操作。

备案描述和24张按模块区分的微信模拟器截图此前已填写，后台现显示小游戏备案审核中。不要把开发版预览成功写成备案或版本审核通过。

下一步由发布流程处理：确定上传版本号，上传当前候选；按后台要求完成小游戏备案及小程序备案，随后提交版本审核。最终是否可提交以微信后台实时状态为准。
