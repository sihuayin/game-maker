# 路障战斗试验场景怎样准备

Labels: wayfinder:task
Type: task
Status: resolved
Owner: codex
Blocked by: 05, 11, 12
Parent: [《王国边境》十五关战役与玩法扩展](../map.md)

## Question

为[第八关路障怎样验证与定数](13-barricade-validation.md)准备隔离的可运行试验场景：基于现有塔防战斗规则和第八关路线草案，接入可调试的路障及工兵行为，支持相同初始资源与波次下比较修复、建塔、兵营、破障和波间恢复，能记录余额、漏怪、生命、路障耐久及构建信息。此场景只用于设计验证，不作为正式关卡或发布实现；可调数字为测试参数。完成时提供运行方法及证据，说明与正式游戏的差异和尚需真实手机核验的项目。

## 进展：无界面规则试验

[隔离试验脚本](../prototypes/barricade-testbed.mjs)加载现有战斗、塔、兵营和波次源码，在内存中替换敌人移动中的路障交互；源文件不修改。运行：`node .scratch/kingdom-defense-15-level-wayfinding/prototypes/barricade-testbed.mjs`。可传入 JSON 参数，如 `'{"hp":90,"repairCost":40,"engineerDamage":25}'`；输出带各源码与配置 SHA-256、试验参数、波后金币、生命、漏怪、路障耐久和路障受击记录。

[基线输出](../evidence/barricade-testbed-baseline.json)中，箭塔加修障和只建箭塔两波后分别剩 10 和 8 命；兵营加修障剩 10 命；仅修障后工兵可破障，两波后剩 3 命。各方案使用相同初始资源和波次；额外覆盖暂停后时间不推进、波间重修及破障。样本不能证明正式平衡。

该无界面场景使用现有绿谷路径，不是第八关路线；工兵只是掠夺者参数变体加测试破障伤害，未实现正式工兵动作。路障使用简化移动补丁，未覆盖高密度敌人队列的视觉表现、完整的前后台与切关、真实触屏和小屏反馈。后续补充的可操作草案及其局限见下方。

## Answer

新增[可操作路障战场草案](../prototypes/barricade-arena-prototype.html)，采用第八关示意路线、两波相同敌情和真实共享塔防规则；在内存中注入试验路障移动规则，使用占位工兵。可点地基建箭塔、火炮和兵营，波间修复，调整下一次试验的费用、耐久与工兵破障伤害，暂停及下载包含事件、参数和共享源码哈希的记录。运行方法：在仓库根执行 `python3 -m http.server 4179 --bind 127.0.0.1`，打开 `http://127.0.0.1:4179/.scratch/kingdom-defense-15-level-wayfinding/prototypes/barricade-arena-prototype.html`。

通过 Node 模拟页面环境加载共享脚本，执行一次点地基、修障与开战，第一波结束时记录 1 座塔、剩余 9 命、181 金及损坏的路障；这只验证脚本基本流程，不是浏览器实操、平衡或真实手机验收。先前无界面基线仍使用绿谷路线，不可与此画面混作同一试验。交互战场尚未经过真实设备检验，工兵和视觉为占位，路障移动补丁未覆盖正式发布所需边界；[路障定数](13-barricade-validation.md)须另行对照不同布防与触屏。

试验材料保存在分支 `prototype/kingdom-barricade-arena`，提交 `aaae633f7c80ba60a8f2132b202ff95fe86f3d7d`。
