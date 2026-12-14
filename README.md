# 圣诞拾光树 · Christmas Memories Tree

把一年的照片藏进一棵会发光的树。点一张照片，它会飞到眼前。向右慢慢倾斜，光谱扫过画面，再轻点一下，读背面的祝福。

**[打开交互作品](https://uncertain-musk.github.io/christmas-memories-tree/)　·　[观看 30 秒演示](https://uncertain-musk.github.io/christmas-memories-tree/?demo=1)　·　[下载作品与制作 Skill](https://github.com/Uncertain-Musk/christmas-memories-tree/releases/latest)**

[亲手点亮](https://uncertain-musk.github.io/christmas-memories-tree/?build=1)　·　[进入星云画廊](https://uncertain-musk.github.io/christmas-memories-tree/?gallery=1)　·　[打开比心祝福](https://uncertain-musk.github.io/christmas-memories-tree/?heart=1)　·　[看星愿花火](https://uncertain-musk.github.io/christmas-memories-tree/?wish=1)

![圣诞拾光树首屏](docs/tree.jpg)

| 原色正面 | 倾斜换景 | 星轨卡背 |
| --- | --- | --- |
| ![原色](docs/front.jpg) | ![全息](docs/foil.jpg) | ![卡背](docs/back.jpg) |

## 先试这三种玩法

- **自由探索**　完整树体会自行缓慢旋转，上下左右拖动可环看树、画廊和爱心。转动或缩放后点「回正」或按 R。雪夜有流星和偶尔飞过月亮的驯鹿雪橇。空闲时会随机提示当前可用的操作。点击照片摘卡。右侧轨道键打开绕水晶星和金属星轨公转的画廊，爱心键送出祝福。超过 12 张照片时分组，每组最多 12 张，空闲约 22 秒轮换，也可点页码。
- **亲手点亮**　先看星尘托起水晶星。打开摄像头，单手张掌，在画面下半部慢慢上托，树枝、灯带和闪卡随手掌升降，停住或短暂出镜时保留高度。打个响指，金色星核和冰蓝光浪向外展开成画廊，再双手比心送出祝福。每步也能点金色按钮或画面完成。
- **自动演示**　近景掠过、聚合、环绕、散开、赏卡、比心、归位。点画面或接管键即可继续操作。页面尝试自动播放音乐，浏览器拦截时点一下画面。点音符暂停或开启八音盒。

| 操作 | 摄像头手势 | 鼠标、键盘或触屏 |
| --- | --- | --- |
| 点亮 | 单手张掌、向上托起、响指、双手比心 | 按住上滑可分段托起，也能逐次点击或按空格 |
| 散开和聚合 | 张掌、握拳 | 轨道键 |
| 旋转、摘卡 | 树上食指指向后下点或捏合。画廊下点直接打开最靠近镜头的卡 | 慢拖可 360° 环看，点击摘取，赏卡时慢拖旋转 |
| 赏卡 | 移手带动卡片，手掌转动改变视角，向右倾斜换景 | 慢拖或 A、B |
| 缩放与换卡 | 双手拉开或靠近，快速横挥 | 滚轮、双指、快速横划、方向键 |
| 翻面与收回 | 翻手或响指翻面，握拳收回 | 轻点或空格翻面，Esc 返回 |

手机和电脑打开互动页时会自动申请摄像头权限，允许后才加载手势识别。是否显示许可弹窗取决于浏览器和已保存的权限。右上角可随时关闭或重新开启。演示直达页不主动请求相机。本机文件请用支持摄像头的桌面浏览器打开，网页需 HTTPS 或 localhost。响指看指尖轨迹，不读取麦克风。取景窗可以重新录入静态手势，问号内可开关调试数据。拒绝权限、硬件不可用或模型加载失败仍可用触屏和鼠标。详细说明见[手势指南](skill/references/gestures.md)。

## 冬夜八音盒

本地 Web Audio 合成《铃儿响叮当》和《平安夜》，无需联网或外部录音。页面默认尝试播放。若浏览器拦截，请轻点画面。点音符暂停或开启。网址加 ?camera=off 可关闭自动请求相机，?camera=on 可让自动演示直达页也申请摄像头权限。

## 收集星愿

在自由探索的树景轻点明暗交替、光晕扩散的蓝白色星星，或用食指指向后捏合。读过的星星会变成暖金色。同一颗只计一次。演示版有 24 颗，每片星空 6 颗。点左下角「星愿」重读或换一片星空。收集 5 颗后，摘下发光的树顶星打开信件。翻到每张照片的背面，还能找到与它有关的一段回忆。

进度由当前浏览器保存在本地，分享链接不含进度。隐私模式、清除站点数据或更换设备可能丢失进度。信件随作品打包，可从文件读取，解锁仅用于互动。演示版的八张情侣闪卡各有两个视角，A 图是女生，B 图是男生。树顶信里藏着下一张合照的约定。制作时可用 relationship 指定闺蜜、朋友、家人、同事或情侣，未指定时使用中性祝福。用户自写文案优先。私人作品请用 [gift.json 配置指南](skill/references/art-direction.md) 替换文字。

| 摘到的星愿 | 树顶的信 |
| --- | --- |
| ![摘星](docs/mobile-starlight.jpg) | ![读信](docs/mobile-letter.jpg) |

## 怎样做手势

自由探索会轮换当前可用的操作提示。拖动树或画廊时，前排照片与手指同向，松手后才会滑行。使用相机时，横移手掌转动场景，张掌停稳后进入画廊。比心时两只手的拇指相对，食指或中指也相对。拇指都朝上或都朝下均可，指尖允许留一点空隙。点亮时，取景框和金色按钮显示上托进度。也可以双手搭出树尖上抬。雪花随树生长自然落下。画廊中食指轻轻往下点，直接摘取最靠前的一张，若想挑其他照片，可以指向后捏合。赏卡时手掌侧转，卡片会倾斜，继续翻到手背可看到祝福。

| 单手唤醒 | 树与照片生长 | 响指展开 |
| --- | --- | --- |
| ![水晶星](docs/wake.jpg) | ![同步生长](docs/growth.jpg) | ![画廊转场](docs/unfold.jpg) |

## 星云画廊

张掌或点击右侧轨道键，树上的星光在夜空里散开，照片绕着水晶星旋转。两条星云旋臂从中央伸出画面，竖屏下会随屏幕比例调整倾角。旋臂、星粒和照片一起转动，横移手掌或拖动时同向跟随，松手后随惯性滑行。点右上角分享，让朋友直接进入画廊。

![星云画廊](docs/gallery.jpg)

## 星愿花火与比心祝福

在自由探索中用拇指轻触中指再快速分开，或双击空白处、按 S。六束星光沿弧线飞出，照片依次亮起，约 5 秒后可以再次触发。赏卡时响指翻面，搭建时响指点亮树顶。

点爱心键或双手比心，两束光从心尖升起，在顶部交汇。深酒红与石榴红星云填满心形，随心跳荡开光波。边缘的细碎星尘逐渐融入夜空。闪卡拖着金色星尘沿心形外沿顺时针环游，约 26 秒一圈。自由探索时，用鼠标或食指指向照片，卡片会减速停下，方便点击或捏合摘取。移开或放回后继续转动。系统开启减少动态效果时，环游会放慢。

祝福在心形中央逐句浮现，亲手点亮会播完全部短句，演示版约 12 秒。自由探索时循环播放，直至切换场景或握拳。30 秒自动演示使用最后一句。画廊按环形队列的原始间距与尺寸展示。心形和近景卡片以原尺寸的 1.5 倍为目标，按可用空间保留卡框和操作区域。心形页面点分享，好友会直接看到祝福动画。开启音乐时，响指和比心都配有独立的八音盒短句。

![比心祝福](docs/heart.jpg)

## 送给一个人

**分享网页**　[发给朋友的链接](https://uncertain-musk.github.io/christmas-memories-tree/)可直接打开。在线版右上角分享键会调起系统分享，不支持时复制地址或显示可复制的链接。演示中分享会保留自动演出。点亮开场、画廊和心形的分享链接分别带上 build=1、gallery=1 和 heart=1。互动分享链接按默认规则申请相机权限，收件人可拒绝并继续手动操作。分享的是已部署的网页，私人单文件请直接发送给对方。

**直接发送**　下载单文件 HTML，用支持 WebGL 2 的现代浏览器直接打开。照片、字体、八音盒、识别模型与 WASM 均已嵌入。桌面 Edge 已验证断网摄像头，受限预览器请改用外部浏览器或在线版。

**本地服务和部署**　解压完整版 ZIP。Windows 安装 Python 3 后双击启动.cmd，macOS 或 Linux 在解压目录运行 python3 launch.py。也可以把静态文件放在同一 HTTPS 目录，保留相对目录结构。不要直接双击完整版里的 index.html。

**换成自己的照片**　下载 starlit-christmas-tree.zip，把其中同名文件夹解压到 ~/.codex/skills/，新开对话上传图片，说「用 $starlit-christmas-tree 给我的朋友做一棵全息闪卡圣诞树」。发布包已带运行时。仅从 GitHub 复制 skill 子目录会缺运行时，须先构建。

[制作规则](skill/references/gift-craft.md) 将锦言的写作方法用于卡背、星愿、心形短句与树顶信。逐卡可用 [gift.json](skill/references/art-direction.md) 设置 RuiC 的 finish 材质和 closeup 近景强度。无需另装写作或制卡 Skill。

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

- src/scene/firmament.ts 用一张程序生成的噪声纹理和实时着色器绘制三种场景的夜空。画廊中，星粒、云气和照片共用一个转角。触控设备单独渲染低分辨率远景，保留前景卡片和星尘的分辨率。系统开启减少动态效果时关闭转场光束和镜头推进。src/scene/heart.ts 渲染实心星云与金色拖尾，和照片共用 src/cards/layout.ts 的等弧长轨迹，stardust.ts 负责流星轨道和星愿花火。src/scene 负责冰晶枝梢、沿螺旋上行的暖金光点与冰蓝余光、实例化金属装饰、画廊星尘、雪、倒影与动态分辨率。src/cards 负责画廊、空间定位、卡背和多层 GLSL，近景只保留当前卡的完整纹理。
- src/gestures 将双手关键点、模板与轨迹转为事件。触控设备优先使用 Web Worker，每次只处理一帧，后台能力不可用时回退到主线程并降低识别频率。src/interaction 与 src/main.ts 管理模式、射线选卡和触控。src/cinematic 编排演示和 Web Audio。
- tools/build.mjs 同步网页和 Skill。公开部署包含 public/demo、分享预览图、模型和所需运行时。GitHub Actions 执行构建、单元测试、打包和 Pages 部署。
- 运行 npm test 前先构建。端到端测试见[验收记录](docs/verification.md)。打开 ?debug 可查看状态并回放手部关键点。

[MIT 代码许可](LICENSE)　·　[开源复用与第三方声明](THIRD_PARTY_NOTICES.md)　·　[八张冬日样片](docs/样片创作.md)
