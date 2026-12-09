# 微信预览版自动开波默认值修正（2026-12-08）

用户在iPhone扫码预览时反馈：右下角显示“开始第1波”，没有倒计时秒数，必须点击才能开波。

## 原因与修正

游戏旧设置`kingdom-defense-auto-start-v2=off`会在更新预览包后继续生效。它让`reset()`关闭关卡倒计时，因此右下角没有秒数，首波一直等待点击。此前仅验证了默认设置及模拟器自动设置，未覆盖手机可能保留的旧手动设置。

本次将设置改用`kingdom-defense-auto-start-v3`。新版没有当前设置时默认自动，不继承旧预览版的手动状态；之后玩家主动选择的手动模式仍保存并生效。不删除旧设置，不清理关卡、解锁或成绩。自动模式建塔后的提示改为“倒计时后自动开波 · 可提前开始”，避免继续提示必须点击。

首波倒计时8秒、波间5秒；首次新玩家仍先完成首塔布防。教学、暂停和选择弹窗仍按现有规则暂停计时。第八关沿用去教学后的16/16/20三波及331金，未再改动关卡经济和敌情。

## 可复现验证

命令：`node prototypes/kingdom-defense/tests/wechat-bundle.test.mjs`。

先增加旧手动设置也应默认自动的断言，修正前失败：`旧手动设置不阻止新版默认倒计时`，实际`false`、预期`true`。原始输出保留在`.scratch/kingdom-auto-wave-default-2026-12-08/regression-before.log`。

修正后，从生成的微信包实际启动并驱动动画帧，全程不触摸、不点击开波，验证以下五种情况：

|旧v2设置|当前v3设置|等待十秒的结果|
|---|---|---|
|无|无|首波自动开始|
|on|无|首波自动开始|
|off|无|首波自动开始|
|off|on|首波自动开始|
|on|off|保持手动，等待点击|

各场景同时验证当前关卡与历史成绩保留。日志：`.scratch/kingdom-auto-wave-default-2026-12-08/regression-after.log`。移动触控回归、微信平台适配、旧存档迁移、隔离工兵入口和生成包语法检查也通过。

实际微信模拟器另外设为旧`v2=off`、删除当前`v3`设置，再加载新包并进入第八关：

- 进入后截图显示0/3波、右下角7秒；`/Users/sihuayin/.codex/visualizations/2026/12/08/01a25407-ee8f-7062-b678-eac098f9937d/wechat-auto-wave-v3-countdown-20261208.png`。
- 不点击开波，八秒后的截图显示1/3波、场上16名敌人；`/Users/sihuayin/.codex/visualizations/2026/12/08/01a25407-ee8f-7062-b678-eac098f9937d/wechat-auto-wave-v3-started-20261208.png`。
- 查询确认测试期间旧设置为off、当前设置为空；测试后恢复了模拟器原先的旧on设置。未将模拟器留在暂停状态。

手机旧设置未直接读取；上述复现与用户描述一致。新包尚待用户在iPhone复测，不能将模拟器结果写成手机验证通过。现有手机包也可通过“暂停 → 开启自动开波 → 继续战斗”立即恢复计时，无需清理存档。

## 最新发布候选

- 活跃微信工程：`/Volumes/shy/some-projects/game-maker/prototypes/kingdom-defense/dist-wechat`。
- 独立候选：`/Volumes/shy/some-projects/game-maker/.scratch/kingdom-release-2026-12-08-auto-wave-v3/build`。
- 生成game.js SHA-256：`4f404dc2847024786abf0d9d9f480ac5d97e91f07cbe07f1ee3897f8f75ce1b1`。
- 配置SHA-256：`9543f711b602eec4ab8678ccdb1e81b41a295621ac2b1f953ba10cb8ca5cf7cc`，与去教学候选相同。
- 独立候选原始文件13,846,052字节；`manifest.json`记录源码及生成文件摘要，运行文件与活跃工程匹配。
- 微信预览打包成功：总计13,746,519字节，主包376,630字节；结果保存在独立候选的`wechat-preview-result.json`。
- 新二维码：`/Users/sihuayin/.codex/visualizations/2026/12/08/01a25407-ee8f-7062-b678-eac098f9937d/wechat-release-auto-wave-fixed-20261208-v3.jpg`。
- 导出ZIP：`/Users/sihuayin/.codex/visualizations/2026/12/08/01a25407-ee8f-7062-b678-eac098f9937d/面向兴趣的游戏-微信发布候选-20261208-v3-自动开波修正.zip`。

v2去教学候选及其二维码不包含这次默认值修正，作为历史保留。本次尚未上传、提交版本审核或发布。
