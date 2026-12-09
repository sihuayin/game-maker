# iPhone 无声：原生音频修正与验证

用户反馈：iPhone 上建塔音效与背景音乐均无声，关闭静音并调高媒体音量后仍无声。未取得该手机的运行日志，不能确认唯一的设备侧根因。

原实现只使用 WebAudio 振荡器合成声音，异常被忽略；已有上下文暂停后，触摸不会再次尝试恢复。模拟器的 WebAudio 节点接口可调用，不能据此认定 iPhone 可听到声音。微信文档还注明 setInnerAudioOption 不兼容 createWebAudioContext，不能只设置静音键参数来修复该通道。

修改：微信环境改用 InnerAudioContext 原生驱动与包内 PCM WAV，显式关闭 useWebAudioImplement 并设置 obeyMuteSwitch=false。原有音效参数及旋律共用 audio-cues.js，在构建时生成八种音效及一首循环背景音乐。首次触摸后启用，开启音效时播放确认音；暂停或菜单暂停背景音乐，退后台销毁播放器，再次触摸重建。失败记录 [kingdom-audio] 与错误码，并允许下次操作重试。网页版保留 WebAudio，并在每次触摸中重试恢复 suspended/interrupted 状态。

验证：

- wechat-platform.test.mjs 通过：WebAudio 不可用时仍可调用原生播放、首次触摸门控、暂停/继续、前后台重建、失败重试和旧错误回调隔离。
- wechat-bundle.test.mjs 通过：实际生成包的触摸建塔与运行帧分别触发音效和音乐；九个 WAV 均为有效 PCM，包含非零声音采样且未被忽略规则排除；覆盖前后台恢复及游戏主要操作。
- mobile-interaction.test.mjs、ford-decision-integration.test.mjs、seventh-experiment.test.mjs、wechat-chapters-build.test.mjs 通过。
- Node 语法及改动空白检查通过。
- 微信开发者工具重新编译后，build.wav 与 music.wav 均收到原生 onPlay 事件；错误与 [kingdom-audio] 日志过滤无匹配。这证明模拟器接受原生资源并触发播放，不代表 iPhone 扬声器听感验收。

iPhone 仍需通过新预览包复测：首次进入后点击建塔、关闭再开启音效（应有确认音）、开始交战（应有音乐和攻击声）、切后台再返回并点击继续。尚未上传体验版、提审或发布。

参考：[微信原生音频](https://developers.weixin.qq.com/minigame/dev/api/media/audio/wx.createInnerAudioContext.html)、[音频选项及兼容限制](https://developers.weixin.qq.com/minigame/dev/api/media/audio/wx.setInnerAudioOption.html)。

生成包 game.js SHA-256：`e700cf623e82d38cb24e6d028cf0457a81fd2556186346043b273cce12bc2d28`。

音频总字节：464336。

## 用户真机复测确认

2026-12-08 用户在本会话明确反馈「已确认音效和音乐正常」，对应问题为原生音频修正后新包在 iPhone 上的复测。iPhone 音效和音乐据此记录为用户确认通过；设备型号、iOS/微信版本和完整后台恢复步骤未提供，不扩展为所有设备及全部音频场景通过。
