---
name: starlit-christmas-tree
description: 用用户上传的一张或多张照片制作可赠送的圣诞拾光树全息圣诞树。适用于照片圣诞树、手势点亮、3D 闪卡相册、圣诞节互动礼物与离线网页贺卡。生成均支持双手识别的本机单文件 HTML 和完整版 ZIP。
---

# 圣诞拾光树

## 准备

1. 查看本次用户选中的图片，确认可见主体、面部、边缘题字、合照及方向。原始图片与私人祝福留在本地。仅在明确要求公开该批素材时发布。没有可用图片且用户要求保留本人或宠物时，索取图片。禁止拿演示照片替换用户素材。
2. 先读 [锦言写作与 RuiC 制卡](references/gift-craft.md) 和 [艺术与配置](references/art-direction.md)，按照片定顺序，按收件人和场合写卡背、星愿、心形短句与树顶信。逐图决定取景、层次、近景强度和材质，写入 gift.json。手势作品另读 [操作与验收](references/gestures.md)。
3. 检查 assets/runtime/index.html。发布包内已含运行时。若正在源码仓库内工作，在包含 package-lock.json 的根目录运行 npm ci 和 npm run build。若仅拿到缺少运行时的目录，获取完整发布包或从同版本仓库构建。保留原有 ruic-card-skill，使用本目录内已同步的分层算法。
4. 在独立 Python 3.11+ 环境安装 requirements.txt。优先使用已安装的 Edge 或 Chrome，否则运行 python -m playwright install chromium。命令以此 Skill 目录为工作目录。

## 制作

在项目仓库外新建私人工作区，写入 UTF-8 的 gift.json。用按顺序排列的本地路径替换示例参数。

~~~sh
python scripts/build_tree.py --out "输出目录" --config "祝福/gift.json" "照片/初雪.jpg" "照片/路灯.png"
python scripts/verify.py "输出目录" --channel msedge --show
~~~

使用 Playwright 自带 Chromium 时去掉 --channel msedge。没有自定义文案时可去掉 --config。切勿传入不受信任的预制相册。制作中间图只留在校样目录。没有合适的本机权重时脚本会尝试从 rembg 下载经摘要校验的 u2netp，禁止联网时使用本地权重或人工遮罩。

## 复核和交付

逐一查看校样的原色正面、主体遮罩与第二幅图。检查关键人物、文字、头发、主体边缘与背景修补。主体不准确时给出人工纠正的 mask 或调整 focus、contain、background，在新目录重跑。不得伪造完成状态或用整图冒充主体。查看验收目录内两种屏幕下的正面、换景、卡背、画廊与祝福。检查摘星、进度、心形文字切换和树顶解锁。修正换行、遮挡或裁边后再交付。若浏览器自动化不可用，应说明未验证内容。

交付圣诞拾光树.html 和圣诞拾光树-完整版.zip 的本地链接，简述操作、第二视角来源和实测边界。单文件 HTML 可直接打开，内置识别模型，默认尝试播放本地八音盒。手机和桌面打开互动入口时均申请摄像头权限，授权后才加载手势识别。在线版可分享当前部署地址，单文件直接发送给收件人。提醒接收人可拒绝授权、关闭摄像头或点音符暂停。完整版需解压后用 Python 启动或部署在 HTTPS。校样和验收截图供本地复核，不随礼物压缩发送。
