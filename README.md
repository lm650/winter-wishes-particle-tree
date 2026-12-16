# Merry Christmas · 星光贺卡

[在线体验](https://lm650.github.io/winter-wishes-particle-tree/)由 GitHub Pages 从 `main` 分支发布。无需构建。

本地可以直接双击 `index.html`。如要试摄像头手势，在项目目录运行 `python -m http.server 8000 --bind 127.0.0.1`，然后打开 `http://127.0.0.1:8000/`。

点击「开启祝福」播放音乐并开始动画。光点爆成星尘，从地面聚成树；树冠点亮后画面移向左侧，祝福在右侧逐行显现。竖屏上，祝福显示在树下。打开 `/?view=card` 可直接看成品；偏好减少动态效果的访客也会直接看到成品。

点击画面或「散开星尘／聚拢成树」聚散粒子，拖动旋转。「重播开场」可以重新看动画。右上角可以暂停音乐、进入全屏、切换星系或启用手势。摄像头需要 HTTPS 或 localhost，启用时才加载 MediaPipe；手势识别在浏览器中运行。

祝福正文和日期位于 `index.html` 的 `#message`。如需加语音，可把音频放在项目目录，并给 `#voice-greeting` 加上 `src`；开场会等语音结束再聚成树。

背景音乐为《平安夜》（Franz Xaver Gruber，1818）的器乐改编。
