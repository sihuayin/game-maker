# 表现与运行事件的完整契约

Labels: wayfinder:grilling
Type: grilling
Status: resolved
Owner: codex
Blocked by: 14, 15

## Question

如何明确表现与关卡清单的序列化字段、事件载荷、路径解析以及事件预算超限行为，使提案可校验并交付治理评审？

## Answer

- 地图绘制用资源引用和目标矩形数组；入口位于路径起点，家园位于终点。使用资源包的尺寸和锚点，缩放须显式声明；规则独立于表现。
- HUD 提案为 `PresentationSpec`：`tiles: Draw[]`、`entrance: Ref`、`home: Ref`、`buildHint: Ref`、`hud`（`panel: Draw`、`towerButton: Control & {step: Point}`、`start`、`cancel`、`upgrade`、`remove`、`retry`、`nextLevel`、`firstLevel` 均为 `Control`，`readout: {at: Point; step: Point}`）。`Ref={asset, anim?}`、`Draw={ref, rect}`、`Control={ref, rect, hitRect}`；各对象严格校验，塔按钮按塔顺序和步长派生，显示及触碰区域在视口内，重叠控件不能同时响应。
- 事件补充 `area-fired {sourceId,x,y,radius}` 和 `entity-exited {targetId,reason,lifeLost}`，退场原因仅 `defeated|reached-goal`；击败的生命扣减为零，抵达记录实际扣减，奖励仅在击败事件。事件为运行内有序通知，不是跨运行稳定协议或存档；持久化/公共协议须另行治理。
- 清单路径相对清单目录解析，拒绝绝对路径、目录穿越和指向交付根外的符号链接；装配验证引用、关卡 ID 和格式，失败不得进入半初始化状态。
- 预算按实际处理的离散事件计数，包括生成、到期、抵达、碰撞、开火和玩家动作，不按渲染帧计数。超限停止推进，返回已处理状态和模拟时间并进入运行错误，记录错误码、上限、计数和时间；不得判胜或游戏失败，可重新开始。上限为运行时常量，具体值须实施前测量、评审并固定；不得静默丢弃事件。
