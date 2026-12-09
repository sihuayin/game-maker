# 08 票非真人续查（2026-12-03）

本次范围：现行工作区两名首领帧、10/12/15 关场景及素材追溯。未上传、未发布、未进行真人或微信真机验收。

## 首领动作与脚部

- 浏览器连接初始化后未发现可用实例；本地预览服务本身可响应。没有获得本轮连续实战画面，因此不能判断运行中的动画连贯、遮挡、双向镜像或脚部滑动。
- [逐帧地面线对照](boss-contact-review-2026-12-03.png)覆盖两首领行走、攻击、倒地各四帧（红线为画布第 176 行），可用于定位可能的接触问题；这是静态素材对照，不是运行录像。站立帧中武器、披风等也可能靠近画布底部，不能将最低像素当成真实脚底。
- `tests/siege-unique-assets.test.py` 新增中心下半身区域的半透明阈值检查，分别对行走、攻击、受击四帧核查最低非透明行的波动不超过 3 像素。两套均通过；这只是排除大部分武器的近似指标，不识别脚、不能证明实际脚底接触；倒地不适用该指标。

## 三关场景

三关配置仍采用既有平铺地表调色、程序地形和生成地标混合；第 10 关两处残墙、第 12 关三处峡谷岩壁、第 15 关两处王城墙段。`tests/scene-details.test.mjs` 验证地图内边界、道路/地基避让及各主题地标数量；本轮通过。已有浏览器开局局部观察见 `release-art-gap.md`，但本轮没有全图/战斗画面，无法认定三关独立完整美术已完成。应在浏览器可用时逐关检查完整地图、战斗密集状态及视口滚动；需补充独立主题组合与相关遮挡证据。

## 素材发布权利

本地配置的当前生图端点并非官方 `api.openai.com`；账本中的 `openai` 表示请求协议，模型名称不证明服务商是 OpenAI。不得将 OpenAI 官方条款直接当作此服务的账户协议。生成时间对应的实际服务运营方、合同/条款版本及输出发行许可需要从账户或服务协议取得；参考图 `style-reference.png`、`battle-reference-v2.png` 的权利人、取得途径及输入生成的授权仍无证据。不能仅凭调用账本、散列或衍生重建推断发布权。真实账号合同与参考图权利无法由代码或自动测试代替，保持未核实。

## 回归

本轮运行 `node --test tests/building-placement.test.mjs tests/scene-details.test.mjs tests/asset-loading.test.mjs tests/wechat-chapters-build.test.mjs tests/wechat-bundle.test.mjs tests/tenth-boss-balance.test.mjs tests/fifteenth-boss-balance.test.mjs`：7 项通过。运行 `python3 tests/siege-unique-assets.test.py` 和相同命令加 `royal`：均通过。微信模拟测试不是真机。资产及来源清单参见 `release-asset-inventory-2026-12-03.json` 与 `release-art-rights-register-2026-12-02.md`。08 保持 open。
