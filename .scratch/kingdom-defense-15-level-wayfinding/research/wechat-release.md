# 微信小游戏 15 关版本：发布与包体约束调研

查阅日期：2026-11-29。来源为微信官方文档；平台规则和账号实际状态应在提交前复核。本调研没有查看小游戏管理后台，亦未验证本游戏的资质。

## 版本与审核

- 微信将代码包区分为开发版、体验版和正式版；开发版预览和上传成功不能证明正式发布成功。[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html)
- 官方接入指南称小游戏发布前须完成版本审核和备案流程。游戏开发可与相关流程并行；部分版本审核和资质审核也可并行，具体受类目限制。[小游戏接入指南](https://developers.weixin.qq.com/minigame/introduction/guide/index)
- 版本审核指引的后台入口为「版本管理 → 开发版本 → 提交审核」，列有引擎、隐私保护指引、适龄提示、版本更新说明及苹果开发者账号等字段；审核通过后还须完成小程序备案才能发布。[版本审核](https://developers.weixin.qq.com/minigame/introduction/guide/bbsh)
- 官方的 [IAA 发布指引](https://developers.weixin.qq.com/minigame/introduction/guide/iaa) 将 IAA 定义为通过广告盈利，列出名称、头像、类目、适龄提示、资质、版本审核和备案等环节。没有广告、没有付费的游戏不能仅凭该定义断定属于 IAA，应按账号后台的实际分类和资质流程核对。
- [资质审核（IAA）](https://developers.weixin.qq.com/minigame/introduction/guide/zzsh-iaa) 在操作流程中说明选择「小游戏当前及未来均不需要开通虚拟支付」的情形及部分材料触发条件；具体游戏类目、主体、著作权和主管部门要求均需逐项核对，不能推断该游戏已具备发布资质。游戏类目应与实际内容一致，部分二级类目发布后不可修改。[类目设置](https://developers.weixin.qq.com/minigame/introduction/guide/type)
- 官方给出的办结时限是估计值，不是承诺。是否需要其他游戏出版审批或材料、已上传版本及账号实际审核和备案状态，本次未取得足够证据，不作判断。

## 包体和资源

- 现行微信官方文档：主包不超过 4 MB，主包加全部分包总计不超过 30 MB；普通分包单包不设大小上限，独立分包不超过 4 MB。[代码包](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/code-package.html) · [分包加载](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)
- `wx.loadSubpackage` 触发下载与加载；可把非首屏内容放入分包，并在加载成功后使用；需要考虑加载失败与重试。主包与分包是否满足限制应以 15 关候选版在微信开发者工具中实际打包结果为准。[分包加载](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)

## 隐私和真机

- 官方要求先自查是否处理个人信息；未处理任何个人信息可按文档在后台作相应声明，处理个人信息则应披露、获得授权并按其要求上报。是否适用于本游戏必须以实际代码、第三方组件及后台配置核实，不能因单机或无广告而直接推定。[小游戏隐私合规开发指南](https://developers.weixin.qq.com/minigame/dev/guide/open-ability/privacy.html)
- 官方提供通过开发者工具连接手机的真机调试能力，适合核对触摸、前后台、音频和资源加载；自动测试不能替代实际手机记录。[真机调试](https://developers.weixin.qq.com/minigame/dev/guide/runtime/debug/remote-debug.html)

## 对地图的待决问题

1. 新关卡及素材规模确定后，首屏和后续章节如何组织资源、分包与加载失败恢复，且实测包体满足平台上限？
2. 15 关候选版的真实设备、性能、存档迁移、版本审核与后台资料如何验收，并记录哪些前置条件尚未满足？
3. 账号实际选择何种类目、主体对应的资质及备案要求是什么？需有后台权限的负责人核对，不凭推测关闭。
