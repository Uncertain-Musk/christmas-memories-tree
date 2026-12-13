# 星屑藏片 · Starlit Christmas Tree

把一年的照片藏进一棵会发光的树。点一张照片，它会飞到眼前。向右慢慢倾斜，光谱扫过画面，再轻点一下，读背面的祝福。

**[打开交互作品](https://uncertain-musk.github.io/starlit-christmas-tree/)　·　[观看 30 秒演示](https://uncertain-musk.github.io/starlit-christmas-tree/?demo=1)　·　[下载作品与制作 Skill](https://github.com/Uncertain-Musk/starlit-christmas-tree/releases/latest)**

![星屑藏片首屏](docs/tree.jpg)

| 原色正面 | 倾斜换景 | 星轨卡背 |
| --- | --- | --- |
| ![原色](docs/front.jpg) | ![全息](docs/foil.jpg) | ![卡背](docs/back.jpg) |

## 先试这三种玩法

- **自由探索**　完整树体会自行缓慢旋转，拖动可调整角度。点击照片摘卡。右侧轨道键打开绕水晶星和金属星轨公转的画廊，爱心键送出祝福。超过 12 张照片时分组，每组最多 12 张，空闲约 22 秒轮换，也可点页码。
- **亲手点亮**　从星尘开始，按底部提示逐步点亮。可以连续点金色按钮完成六步，也可以点右上角手势键，授权后用双手完成。
- **自动演示**　近景掠过、聚合、环绕、散开、赏卡、比心、归位。点画面或接管键即可继续操作。页面尝试自动播放音乐，浏览器拦截时点一下画面。音符可暂停，旁边的歌单按钮可选曲。

| 操作 | 摄像头手势 | 鼠标、键盘或触屏 |
| --- | --- | --- |
| 点亮 | 双手平放、成峰上抬、食指画圈、响指、双掌展开、比心 | 逐次点击或按空格 |
| 散开和聚合 | 张掌、握拳 | 轨道键 |
| 旋转、摘卡 | 移动手掌，食指指向稍停，指示圈亮起后拇指与食指捏合 | 拖动、点击 |
| 赏卡 | 缓慢移手，向右越过约 15° 换景 | 慢拖或 A、B |
| 缩放与换卡 | 双手拉开或靠近，快速横挥 | 滚轮、双指、快速横划、方向键 |
| 翻面与收回 | 拇指和中指接触后快速分开，握拳收回 | 轻点或空格翻面，Esc 返回 |

普通入口会请求摄像头权限。选择允许后，右上角可以随时关闭或重新开启。演示直达页不主动请求相机。本机文件请用支持摄像头的桌面浏览器打开，网页需 HTTPS 或 localhost。响指看指尖轨迹，不读取麦克风。取景窗可以重新录入静态手势，问号内可开关调试数据。拒绝权限、硬件不可用或模型加载失败仍可用触屏和鼠标。详细说明见[手势指南](skill/references/gestures.md)。

## 圣诞歌单

按顺序尝试播放 Frank Sinatra 的 Jingle Bells、Mariah Carey 的 All I Want for Christmas Is You、Wham! 的 Last Christmas、Bing Crosby 的 White Christmas 和 Bobby Helms 的 Jingle Bell Rock。在线播放使用 Spotify 嵌入播放器，需要联网，片段或完整播放取决于地区、账号和浏览器。歌曲录音不随作品分发。加载失败时使用本地八音盒版 Jingle Bells。

歌单可导入有权使用的本地音频。英文曲名匹配对应位置，其余按选择顺序填入。选入的音频只在当前页面可用。打开网址加 ?camera=off&music=local 可关闭启动相机和在线音乐请求。两项不影响手动开启摄像头与本地音频播放。

## 送给一个人

**直接发送**　下载单文件 HTML，用支持 WebGL 2 的现代浏览器直接打开。照片、字体、八音盒、识别模型与 WASM 均已嵌入。桌面 Edge 已验证断网摄像头，受限预览器请改用外部浏览器或在线版。

**本地服务和部署**　解压完整版 ZIP。Windows 安装 Python 3 后双击启动.cmd，macOS 或 Linux 在解压目录运行 python3 launch.py。也可以把静态文件放在同一 HTTPS 目录，保留相对目录结构。不要直接双击完整版里的 index.html。

**换成自己的照片**　下载 starlit-christmas-tree.zip，把其中同名文件夹解压到 ~/.codex/skills/，新开对话上传图片，说「用 $starlit-christmas-tree 给我的朋友做一棵全息闪卡圣诞树」。发布包已带运行时。仅从 GitHub 复制 skill 子目录会缺运行时，须先构建。

| 移动端 | 全息近景 | 心形祝福 |
| --- | --- | --- |
| ![手机树](docs/mobile-tree.jpg) | ![手机近景](docs/mobile-foil.jpg) | ![手机心形](docs/mobile-heart.jpg) |

## 从源码运行

依赖 Node.js 24、npm、Python 3.11+。命令在仓库根目录执行。

~~~sh
npm ci
npm run build
npm test
node tools/serve.mjs
~~~

访问 [本机服务](http://127.0.0.1:4173/)。开发命令 npm run dev 构建一次后启动服务。修改源码后重新构建。产物 dist 是可部署的公开样片版，skill/assets/runtime 是不含样片的同一套引擎。

~~~sh
python -m pip install -r skill/requirements.txt
python -m playwright install chromium
python skill/scripts/build_tree.py --out ../gift --config ../gift.json ../snow.jpg ../home.png
python skill/scripts/verify.py ../gift --show
python tools/pack_skill.py ../downloads
~~~

已有 Edge 时可跳过浏览器安装，验收命令附加 --channel msedge。配置可省略，详见[配置样例](skill/references/art-direction.md)。可用 --prepared public/demo 代替配置与照片来打包公开样例。脚本不覆盖已有作品，复测时给输出目录换名。

本地制卡优先读取已有 Alpha、人工遮罩或本机分割模型，必要时下载校验过的抠图权重。无法可靠分层时停止并提示修正。单图 B 视角默认取同图原色近景，独立双图使用 second，全图保留模式不自动裁切。请检查校样和验收目录后再赠送。**接收者能提取成品内的图片图层**，私人照片请放在仓库外。

## 模块与验证

- src/scene 负责粒子、实例化金属装饰、双螺旋、星体、雪、倒影与动态分辨率。src/cards 负责画廊、空间定位、卡背和多层 GLSL，近景只保留当前卡的完整纹理。
- src/gestures 将双手关键点、模板与轨迹转为事件。src/interaction 与 src/main.ts 管理模式、射线选卡和触控。src/cinematic 编排演示和 Web Audio。
- tools/build.mjs 同步网页和 Skill。公开部署只复制 public/demo、模型和所需运行时。GitHub Actions 执行构建、单元测试、打包和 Pages 部署。
- 运行 npm test 前先构建。端到端测试见[验收记录](docs/verification.md)。打开 ?debug 可查看状态并回放手部关键点。

[MIT 代码许可](LICENSE)　·　[开源复用与第三方声明](THIRD_PARTY_NOTICES.md)　·　[八张冬日样片](docs/样片创作.md)
