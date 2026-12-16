# 首领转身动作美术优化

Type: improvement
Status: open
Priority: post-release
Owner: unassigned
Blocked by: none

## 背景

攻城督军与王城统帅目前根据目标方向直接镜像，没有独立转身动作。已试验的正面候选存在服饰、武器偏差；110ms 替换方案还会遮住攻击动作，因此没有接入正式游戏。当前直接转向按已确认范围接受，本优化不阻塞 08 首领动画判定或首发准备。

## 完成标准

为两名首领制作与现有正式素材一致的转身动作，在隔离入口与原版对比；在正常波次和双向近战中检查武器、攻击提示及可见脚部的连贯性。避免改变伤害、冷却与碰撞，转向不得隐藏关键攻击提示。记录素材来源、对照与验收范围；真人、小屏和微信真机按相应票据安排，不将模拟结果当作设备结果。

既有[候选与实验](../../../prototypes/kingdom-defense/evidence/boss-contact-animation-independent-acceptance-2026-12-05.md)仅供参考，不视为通过。
