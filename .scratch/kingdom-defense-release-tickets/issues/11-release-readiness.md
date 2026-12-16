# 完成微信小游戏发布准备

Type: release
Status: open
Owner: unassigned
Blocked by: 09-device-validation
Parent: [十五关首发工作清单](../map.md)

## 任务

核对首发无广告无付费、资源包与体积、平台账号资质、权限隐私、审核材料和发布候选构建。

## 完成标准

形成可执行提审清单与已验证证据，列出需账号持有人处理的事项；真人反馈不足时如实记录，不把收集真人反馈设为首发前必备条件；平台规则以实施时官方资料核实，提交发布须有实际平台结果。

## 当前准备

[验证交接与未完成状态](../../../prototypes/kingdom-defense/evidence/release-validation-checklist-2026-12-02.md)已整理；本票仍为 open，相关真实设备、人员或平台结果尚未取得。

## 2026-12-07 本地构建复核

当前工作区生成[本地微信体验工程](../../kingdom-release-current-2026-12-07/build/)：229 项运行素材；文件共 236 项、原始总计 13,361,745 字节，分包原始大小及文件清单摘要见[构建摘要](../../kingdom-release-current-2026-12-07/manifest-summary.json)。摘要哈希是按相对路径和文件 SHA-256 编排的清单哈希，不是微信上传包哈希；未压缩大小不代表上传限制或设备内存。`wechat-chapters-build`、`wechat-bundle`、`asset-loading` 自动回归通过，含微信适配模拟；测试中的广告分支为隔离测试，首发构建脚本将广告关闭。

这不是微信开发者工具上传或平台审核结果。Android/iOS 真机、平台账号资质、官方规则及实际提审材料仍待核实；用户已暂缓真机，本票保持 open。素材许可未核实的风险按用户决定记录，不视为授权证明。

- 2026-12-07：已整理[候选交接清单](../../../prototypes/kingdom-defense/evidence/release-candidate-handoff-2026-12-07.md)，明确游客 AppID、离线资源和本地 ZIP 大小、实际平台测包与资质待核实。未登录平台、未提审或发布；09 真机按用户决定暂缓，11 保持 open。

- 2026-12-07：查阅[微信官方分包文档](https://developers.weixin.qq.com/minigame/dev/guide/base-ability/subPackage/useSubPackage.html)，记录主包 4M、全部 30M 等当前限制，本地未压缩总量约 13.36 MB，仅供预估。开发者工具已登录，但本地导入游客 AppID 工程返回“不存在此 AppID”（code 10），未编译或上传；需有效小游戏 AppID 与相应权限。详情见[候选交接](../../../prototypes/kingdom-defense/evidence/release-candidate-handoff-2026-12-07.md)。

- 2026-12-07：再次在临时副本移除 AppID 后调用开发者工具 CLI 导入，仍返回不存在 AppID（code 10）；电脑控制服务未配置，未能检查图形游客入口。没有上传或提审，详情见[候选交接](../../../prototypes/kingdom-defense/evidence/release-candidate-handoff-2026-12-07.md)。

- 2026-12-07：用户提供小游戏 AppID `wxb1a75a571407fa42`；临时构建副本使用该 AppID 后，开发者工具 CLI 成功打开项目并启动自动化端口。尚未确认游戏编译和运行，也未上传或提审；正式候选配置尚未修改。[详情](../../../prototypes/kingdom-defense/evidence/release-candidate-handoff-2026-12-07.md)。

- 2026-12-07：对用户 AppID 的临时副本尝试开发者工具自动化读取状态，连接响应超时；`engine build` 返回 `Cannot GET /engine/build`。未获得实际编译、运行或测包结果，未上传；[记录](../../../prototypes/kingdom-defense/evidence/release-candidate-handoff-2026-12-07.md)。
