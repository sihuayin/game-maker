# 游戏配置组织示例（讨论稿）

本示例说明职责与引用关系，**不是已经实现或冻结的格式**；字段名称、路径语法、覆盖优先级和迁移规则仍由后续票确定。

```text
homestead/
  game-entry.json                 # 游戏入口与关卡索引
  levels/forest-01.json           # 选用地图、塔、敌人、波次、经济与主题
  maps/forest.json                # 路径、可建位、障碍、碰撞和装饰位置
  towers.json                     # 种类、等级、攻击能力及参数
  enemies.json                    # 敌人的属性、奖励与行为引用
  waves/forest-01.json            # 出怪顺序、数量、间隔、波次奖励
  economy/forest-01.json          # 初始金币、生命及奖励调整
  themes/forest.json              # 场景、塔、敌人、界面及特效资源映射
  debug/balance-a.json            # 独立保存的调试组合；不覆盖正式配置
```

```json
{
  "exampleOnly": true,
  "game": "homestead",
  "level": "forest-01",
  "map": "forest",
  "towers": ["seed", "berry", "ice"],
  "enemies": ["rabbit", "fox", "boar"],
  "waves": "forest-01",
  "economy": "forest-01",
  "theme": "forest",
  "resourcePack": { "id": "homestead-art", "version": "v1" }
}
```

第二款游戏有自己的入口、关卡及默认独立的内容配置，使用自己的地图和主题资源。确需复用时，通过**显式且固定版本**的引用使用共享内容；引用寻址、依赖封装和冲突诊断尚未确定。资源包在项目现有术语中是独立版本化的素材交付物，不包含游戏配置；当前家园试玩直接读取 PNG，资源包接入和迁移仍需后续设计，不能当作已经实现。

此结构是职责示例，不要求每个概念都必须单独成文件。具体配置字段、效果组合、模式支持、资源引用、可空字段与覆盖合并由后续票决定。
