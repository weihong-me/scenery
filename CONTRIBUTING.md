# 参与开发 · Contributing

欢迎提交可复现的体验反馈、兼容性修复、无障碍改进和渲染性能优化。中文及 English 均可。

1. 从 `main` 创建分支。在仓库根目录运行 `python -m http.server 8080 --bind 127.0.0.1`，用浏览器打开 http://127.0.0.1:8080/ 。
2. 修改前记录场景、车型、镜头、时间、天气和声音状态。随机演出请标注实际观察到的时间段。
3. 运行 `node tools/check-shows.mjs` 与 `python tools/check-assets.py`。触及画面、声音或交互时，还需在网页里完整走一遍相关流程。
4. 描述变更和回归范围。不要提交凭据、个人资料、原始音视频、制作母版或没有再分发权的模型。新增资源需附来源、修改说明、适用许可及更新后的摘要。

Start with a small change on a branch from `main`. Include a reproduction link or setup, expected and observed results, browser, GPU, viewport, and power mode. Compare equivalent shots and separate real-time runs from accelerated tests. Check the relevant interactions in a browser after running both checks above. Use only assets you can redistribute and document their terms.

For a rendering change, exercise the studio and both outdoor worlds, a wet surface, a night show, and an eco-mode switch. For audio changes, also test silence before user activation, level controls, switching scenes and stopping playback. For a vehicle change, check front, side, rear, wheel and cabin views as applicable.

The production branch is generated. Submit code changes against `main`.
