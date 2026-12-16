# 新敌人与标记塔战斗试验场景怎样准备

Labels: wayfinder:task
Type: task
Status: resolved
Owner: codex
Blocked by: 04, 05, 12, 17
Parent: [《王国边境》十五关战役与玩法扩展](../map.md)

## Question

为[新敌人实战与可读性怎样验证](15-enemy-validation.md)和[标记塔实战规则与平衡怎样确定](16-mark-tower-validation.md)准备隔离的可运行试验场景：基于现有战斗规则及路障试验场景，增加可调的旗手范围保护、工兵和标记塔，并保持旧塔自动选敌、兵营交战与路障状态可观察。支持相同初始资源和敌情下比较塔型与布防，记录目标、命中、保护、标记、敌人生命、路障耐久、漏怪、生命、金币和构建信息。提供运行方法和对正式实现的差异；不把模拟结果当成真机或真人验收。

## Answer

已准备[隔离战斗试验脚本](../prototypes/enemy-combat-testbed.mjs)：加载共享战斗、自动选敌、兵营、波次及路障试验补丁，在内存中加入旗手范围减伤和标记塔。运行 `node .scratch/kingdom-defense-15-level-wayfinding/prototypes/enemy-combat-testbed.mjs`；可用 JSON 参数调整 `bannerRange`、`bannerReduction`、`markRange`、`markDuration`、`markInterval`、`markMultiplier`、`engineerDamage`。记录含源码和配置哈希、候选参数、自动攻击目标、士兵事件、标记、每次命中的原伤害/保护/标记/结果、破障和生命金币；工兵与旗手为现有掠夺者的占位变体。

[基线输出](../evidence/enemy-combat-testbed-baseline.json)从同样 300 金、同一敌情开始：箭塔剩 8 命；箭塔加标记塔剩 9 命；火炮剩 9 命；箭塔加兵营剩 10 命。各自花费不同，不能据此判定哪种更划算或已平衡。命中记录中火炮有 2 次受旗手保护的伤害，标记塔方案有 9 次标记命中；改变范围和倍率后脚本仍可运行。样本只有一波，尚不能证明整关可通关。

试验暂用现有绿谷路线，标记选行进最前方敌人，按现有抗性、旗手减伤、标记增伤顺序计算，均为待比较的试验假设；没有正式图像、动作、触屏界面，碰撞与路障只是原型补丁。重叠旗手、距离边界、完整命中时序、多种打法与手机可读性需由[新敌人实战验证](15-enemy-validation.md)和[标记塔平衡](16-mark-tower-validation.md)分别处理。脚本在分支 `prototype/kingdom-enemy-combat-testbed`，提交 `3305f8dba83d527da6245d9dd5a5dccfa48e85e2`。
