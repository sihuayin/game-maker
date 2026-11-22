# 现有塔防能力与差异核查

日期：2026-11-22。范围是静态代码、当前自动检查与已有试玩记录；本次未重新运行浏览器通关，也未穷举正式契约的所有历史消费者。此文提供事实，不决定应选择哪套实现。

| 维度 | 正式 `td-config/v1` 与塔防外壳 | 家园独立试玩 | 对复用的影响 |
| --- | --- | --- | --- |
| 运行结构 | [场景装配](../../packages/demo/src/td/world.ts)与[纯模拟](../../packages/demo/src/td/sim.ts)分离，Phaser [外壳](../../packages/demo/src/shell/entry.ts)根据格式启动；[站点装配](../../packages/demo/src/td/site.ts)消费资源包和配置。 | [试玩页面](../../prototypes/homestead/playable-slice-prototype.html)集中管理状态、交互、绘制与加载，另有地图、调度和几何辅助模块；README 明确其独立于共享运行时。 | 已有两套消费者；提取不应默认替换任一套或假设它们已共享核心。 |
| 地图 | [契约](../../packages/contracts/src/td-config.ts)使用字符地块、折线路径、固定插槽及终点；校验地块和路径一致，可派生缺省路径。 | [Tiled 子集](../../prototypes/homestead/tiled-slice.js)读取地面、道路、对象、碰撞、建造位、路径、关键点和可选装饰；支持有限正交地图和指定图集格式。 | 两者格式、数据职责与限制不同；应先明确转换后语义及无法表示的内容。 |
| 放置与清障 | 模拟动作包含建造、升级、开波；使用预设插槽，模拟状态没有家园清障动作或障碍释放逻辑。 | 指定可清障碍，伤害、奖励、占格释放和可开放建造格由地图提供；支持跨格障碍。 | 不能把正式固定插槽等同于动态清障解锁；需明确迁移和回归。 |
| 塔与攻击 | 塔固定两级；`single` / `aoe`，索敌 `first` / `strongest`；开火即时扣血，弹体只表现。`aoe` 以塔为中心覆盖射程内敌人。 | 每塔等级数组；`single` / `splash` / `slow`，追踪弹体命中后结算；范围伤害以命中位置为中心；可手动指定怪物或障碍。 | 同名范围攻击、弹体速度与失效时机不等价；需要显式行为版本或适配，不能仅转换字段。 |
| 敌人与状态 | 敌人可配置血量、速度、击杀奖励、平减护甲和漏怪伤害；叠减速取更慢系数及更晚结束时间。 | 配置血量、速度、奖励、终点伤害、行走帧；支持减速和受击红闪；当前未见护甲字段。 | 护甲和效果叠加等规则需逐项比较，不能从名称推断语义等价。 |
| 时间与波次 | 坐标为整数像素，速度像素/秒；攻击和波次时间以毫秒表达，出怪组的延迟相对波次开始，可并行；模拟切成 16 ms 固定步。 | 时间参数以秒表达；分组依次生成，`after` 是组间等待；战斗分小步推进，倒计时按现实时间，暂停或页面隐藏时停止。 | 单位转换还须处理并行/串行、计时和暂停规则，不能只乘以 1000。 |
| 经济 | 初始资源、生命、击杀奖励、每波统一奖励；构造与升级扣费。 | 额外支持每关击杀奖励倍率、分波奖励、清障奖励、移除不退款。 | 必须分别验证奖励、取整与操作语义，避免配置兼容但结果漂移。 |
| 素材与主题 | `td-config` 使用资源包引用和动画等信息，站点装配校验引用与几何。 | [配置清单](../../prototypes/homestead/config/manifest.json)引用塔、敌人、关卡、主题；PNG、行走帧、地图图集和部分 UI 素材由页面加载。部分文案、目标外观和尺寸仍在页面中。 | 换主题并不等于整款游戏可完全换皮；资源身份、动画及表现接口需设计。 |
| 调试与证据 | [td-balance](../../packages/demo/probe/td-balance.mjs)可对固定示例用 JSON 路径覆盖参数并输出分波结果；[td-sweep](../../packages/demo/probe/td-sweep.mjs)扫描倍率，使用参考玩家。其示例、资源包与策略绑定，不能直接当成跨游戏产品工具。 | [配置演示工具](../../prototypes/homestead/tools/create-config-demo.py)、`check-config.mjs` / `check-map.mjs` 及人工试玩记录；尚未见可交互保存组合与统一结果的产品界面。 | 现有工具可借鉴，但组合、来源、版本、真实输入与跨实现可比性尚待设计。 |

## 本次检查

- `pnpm exec vitest run packages/contracts/tests/td-config.test.ts packages/demo/tests/td-sim.test.ts packages/demo/tests/td-world.test.ts packages/demo/tests/td-site.test.ts packages/demo/tests/td-winnable.test.ts`：5 个测试文件、122 项通过；证明所选自动测试通过，不等同于所有历史游戏或人工试玩通过。
- `node prototypes/homestead/tests/config-schedule.test.mjs`、`collision-geometry.test.mjs`、`tiled-encoding.test.mjs` 和 `node prototypes/homestead/tools/check-config.mjs`：通过；覆盖配置、地图编码和几何等，不证明全部玩法或设备体验。
- 既有[森林试玩记录](../../prototypes/homestead/evidence/forest-playthrough.md)包含正常资源的不同塔组合与调参记录；[配置演示记录](../../prototypes/homestead/evidence/config-upgrade-check.md)覆盖独立副本，但注明未完成部分全关和触屏验证。正式链路历史[规划记录](../td-compile-v1/map.md)记载站点装配与浏览器运行；本次未重新复现。

## 待后续决策的问题

先确定第二款游戏验证范围，再决定以何种接口共享规则；即时与命中结算、范围攻击中心、波次调度、单位、护甲、清障和表现资源均需明确定义。现有工具和测试可作为起点，不能单凭相似字段承诺第二游戏仅靠换配置完成。
