# 复用与署名

本项目新编写的代码采用 [MIT](LICENSE)。静态网页内嵌运行时许可，完整包也保留 licenses 目录。以下上游组件及其权利归属各自作者。

| 来源 | 本项目中取用的部分 | 许可 |
| --- | --- | --- |
| [Grand Luxury Tree · Pan Wang](https://github.com/Timo8848/gesture-Christmas_tree-3d_with_photo) | src/scene/ornaments.js 的实例化装饰、聚散坐标、环境与灯光。适配树体生长和统一渲染器 | [MIT](licenses/Timo8848.txt) |
| [ASCII Christmas Tree · nanha0130](https://github.com/nanha0130/ascii-christmas-tree) | src/gestures 下的 hands、gestures、poses、采样模板。增加按需加载、释放、指尖选卡和模式映射 | [MIT](licenses/nanha0130.txt) |
| [3D Christmas Tree · oxomkbk](https://github.com/oxomkbk/3D-Christmas-Tree) | src/cards/layout.ts 的相对槽位和弧形画廊。心形轨迹由本项目基于 Three.js 贝塞尔曲线绘制 | [MIT](licenses/oxomkbk.txt) |
| [RuiC-card-skill · HRuiCcc](https://github.com/HRuiCcc/RuiC-card-skill) | 参考[上游 8f31e32](https://github.com/HRuiCcc/RuiC-card-skill/tree/8f31e323ccab637671ee5553772873d448868dd4)的图层对齐与验收规则。近景阈值和材质来自本机定制版 scripts/make_card.py，复用本机安装版的 scripts/layers.py 和 assets/player.js 中的圆角卡体、印层、视差、斜向换景与微纹着色器。改为动态提取轮廓、按选中状态释放纹理 | [MIT](licenses/ruic.txt) |
| [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) | WebGL、实例化、环境反射、射线检测 | [MIT](licenses/three.txt) |
| [Lucide](https://github.com/lucide-icons/lucide) | 界面线条图标 | [ISC / MIT](licenses/lucide.txt) |
| [Cormorant Garamond](https://github.com/CatharsisFonts/Cormorant) | Fontsource 拉丁斜体子集 | [SIL OFL 1.1](licenses/cormorant.txt) |
| [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) | JS 与 WASM 双手识别运行时，按锁文件安装 | [Apache 2.0](licenses/Apache-2.0.txt) |

Google [Gesture Recognizer](https://ai.google.dev/edge/mediapipe/solutions/vision/gesture_recognizer) 使用官方 [float16 版本 1 任务包](https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task)。校验值 SHA-256 为 97952348cf6a6a4915c2ea1496b4b37ebabc50cbbf80571435643c455f2b0482。模型为独立第三方资源，不适用本项目代码许可。

辅助制卡使用 Python、Pillow、NumPy、SciPy、ONNX Runtime 和 Playwright。可选的抠图模型由用户本机提供或从 [rembg 模型发布页](https://github.com/danielgatis/rembg/releases/tag/v0.0.0) 下载，未将抠图权重放入仓库与成品。模型来源与使用条件见 [BiRefNet](https://github.com/ZhengPeng7/BiRefNet) 和 [U²-Net](https://github.com/xuebinqin/U-2-Net)。

演示闪卡题字使用 Google Fonts 的 Zhi Mang Xing、Allura、Ma Shan Zheng。三款字体均按 SIL OFL 1.1 使用，子集、原始来源、版权声明与许可全文随 public/demo/collection.json 的 typography 字段分发。各场景插画由项目内的绘图脚本生成。

演示闪卡使用经提供者授权公开展示的 16 幅情侣照片图层，见[样片创作记录](docs/样片创作.md)。未使用参考仓库的相片、卡背、音轨或用户私人相册。星云背景由程序实时绘制。仓库保留的两张雪镇远景由 ImageGen 为本项目原创生成，不进入交付包。星轨图案、祝福及传统旋律 Jingle Bells 和 Silent Night 的 Web Audio 八音盒编配由本项目制作。无需第三方音乐服务或音频文件。照片及用户输入不在代码 MIT 许可范围内。
