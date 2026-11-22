# 实施前回归基线（2026-11-20）

代码基线：`576ea0c40eb4c67772ba84ddfbea23f9905e24f5`；测试时工作区的需求与规划文件为未跟踪文件，未修改产品代码。

命令：`pnpm exec vitest run packages/demo/tests/td-sim.test.ts packages/demo/tests/td-world.test.ts packages/demo/tests/world.test.ts packages/contracts/tests/td-config.test.ts`

结果：退出码 0，4 个测试文件、127 项通过。塔防模拟测试读取 `fixtures/td-configs/counter-siege.json` 与 `fixtures/packs/counter-siege/v4/manifest.json`；横版 world 测试读取 `fixtures/game-configs/last-train.json` 与 `fixtures/packs/last-train/v2/manifest.json`。部分测试修改夹具或注入状态，因此这些结果只证明相应测试通过，不证明正常界面通关、浏览器交互或跨玩法原语复用。

实施阻塞：规格要求形成完整契约及对应治理批准后实施受影响的公共接口或生产行为；当前提案仍是草案，模拟步长、预算、完整 schema 和影响评审尚未完成。素材服务及用量未验证。公共 verdict 与关闭开关维持现状。

用户已指定参考图为 [demo.png](../../demo.png)，文件存在且可读取。图中可见青绿色环境、浅色弯曲路径与圆润卡通造型；具体角色和布局不应直接复制。
