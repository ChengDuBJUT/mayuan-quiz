# 数据源说明

本目录的 `mayuan_source.json` 从《马原复习平台》单文件 HTML 提取而来（原文件位于微信接收目录 `.../2026-12/马原复习平台_分享包/马原复习平台.html`）。

提取方式：切出 `<script>` 中「数据定义段」（到 `/* 工具函数 */` 之前），在 Node `vm` 里执行后取 `CHAPTERS` / `QUESTIONS` / `GLOSSARY` / `COMPARE` / `EXAM`，写成 `mayuan_source.json`。源脚本里的 `QUESTIONS.concat` / `ZT.push` 合并逻辑在该执行过程中已生效，所以 `QUESTIONS` 是完整的 511 题。

注意：源数据里 21 道判断题的 `answer` 与 `ansRef` 相反、3 道判断题缺 `answer`；`build_mayuan.py` 的 `tf_answer()` 按 `ansRef` 首句重新判定，不改源 JSON。

维护时直接改 `mayuan_source.json`，再执行 `python tools/build_mayuan.py`。
