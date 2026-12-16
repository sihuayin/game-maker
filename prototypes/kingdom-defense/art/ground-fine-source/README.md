# 三关地表输入

三张 `*-fine-raw.png` 是 2026-12-07 使用用户指定的 imagegen CLI、gpt-image-2 high，以当时 `assets/ground-valley.png` 作为风格参考的生成结果。`wall-fine-prompt.txt` 为王城提示词。要塞和峡谷提示词如下：

- 要塞：Top-down seamless square terrain tile for an existing 2D tower defense game: ruined fortress ground of compacted olive-gray soil and many small scattered stones with sparse grass. Reference establishes hand-painted style and detail scale. Hundreds of small details about 1/35 of image width, restrained contrast, no large slabs, no buildings, no roads, no characters, no text, opposite edges tile seamlessly.
- 峡谷：Top-down seamless square terrain tile for an existing 2D tower defense game: weathered muted brown sandstone soil with many small chips and sparse dry grass, darker than golden roads. Reference establishes hand-painted style and detail scale. Hundreds of small details about 1/35 of image width, restrained contrast, no large slabs, no buildings, no roads, no characters, no text, opposite edges tile seamlessly.

运行 `python3 tools/prepare-fine-ground.py` 可从原图重建正式 PNG，依赖 Pillow 和 NumPy。`*-fine512.png` 是接入前候选快照；旧版正式地表保存在 `evidence/ground-before-fine-2026-12-07/`。参考素材权利和服务条款仍未核实，用户已接受相关风险；本记录不构成授权证明。
