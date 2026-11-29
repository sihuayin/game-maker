# 十五关候选数据适配

这里的 `levels-6-15.json` 是已确认的逐关设计输入，不能直接当作正式关卡。`compileCandidate` 将 720×300 示意坐标转换为当前引擎形状：单路使用 `path`，双入口使用 `paths.north/south` 和显式出生路线，路障点投影为沿路径距离。

调用方须提供当前敌人配置以获得缺失单位警告，例如：

```js
const { level, warnings } = compileCandidate(designLevel, { enemies: config.enemies });
```

返回的 `level` 只是草稿。任何道路占地警告、缺失敌人或缺失新主题都须在正式接入前解决；本适配器未实现战斗画面、首领属性、素材、城堡伤害、路障操作、分包或平衡验证。当前新主题暂用旧地面占位，不能作为完成的美术。双入口仅做出生冒烟，尚未证明完整战役或真机可玩。

校验：`node prototypes/kingdom-defense/tests/campaign-candidate-adapter.test.mjs`。`road-clearance` 使用现有建筑包围盒与道路最小间距规则；开发时需结合真实场景、路线和射程重新布点，而非简单忽略警告。
