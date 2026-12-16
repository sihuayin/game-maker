# 第三章正常资源策略对照（2026-12-02）

以下为引擎自动模拟，不是界面、真人或微信真机验收。固定构建和工作区配置见[十五关基线](campaign-baseline-2026-12-02.md)。各波按脚本地基顺序建一级塔，使用初始金币、正常击杀收入和波间补给，不使用支援、宝物或随机掉落；11–14 关测试脚本记录逐波金币，终关脚本记录金币、路障、修复及漏怪。地基从 0 编号。

| 关卡及脚本 | 方案一：逐波剩余生命 | 方案二：逐波剩余生命 |
| --- | --- | --- |
| 11：`node prototypes/kingdom-defense/tests/eleventh-route-balance.test.mjs` | 按地基顺序箭塔：10 / 9 / 9 / 6 | 火炮与法师塔交替：10 / 10 / 10 / 9 |
| 12：`node prototypes/kingdom-defense/tests/twelfth-route-balance.test.mjs` | 按地基顺序箭塔：10 / 9 / 9 / 8 | 火炮与法师塔交替：10 / 7 / 7 / 7 |
| 13：`node prototypes/kingdom-defense/tests/thirteenth-threat-balance.test.mjs` | 按地基顺序箭塔：10 / 10 / 10 / 9 | 火炮与法师塔交替：9 / 9 / 9 / 9 |
| 14：`node prototypes/kingdom-defense/tests/fourteenth-route-balance.test.mjs` | 按地基顺序箭塔：10 / 10 / 10 / 9 | 火炮与法师塔交替：9 / 7 / 7 / 7 |
| 15：`node prototypes/kingdom-defense/tests/fifteenth-boss-balance.test.mjs` | 1 火炮、2 箭塔、3 法师塔，波间修障：10 / 8 / 7 / 6 / 3 | 3 火炮、4 箭塔，不修障：10 / 8 / 7 / 5 / 2 |

终关保留北南双入口、北路路障及首领，配置未设改道闸门。以上两个终关布防和投入不同，不能把余命差全部归因于修障；两者末波余命较低，需要真实操作及宝物/支援对照。`mobile-interaction.test.mjs` 检查终关失败后重试生命恢复、历史最好成绩保留；规则模拟和程序触控不能证明玩家理解、画面可读或真机性能。各关详细的逐波金币与敌情由脚本输出；不同塔位、随机宝物、真人及 Android/iOS 微信真机仍需后续验收。
