# 视觉及素材记录

游戏以成熟比例、可旋转的 3D 社交换装角色为方向。参考了 [IMVU 官方的角色自定义介绍](https://support.imvu.com/support/solutions/articles/154000196753-what-is-an-avatar-and-how-can-i-customize-it-) 和 [IMVU Studio 服装制作教程](https://create.imvu.com/articles/studio/imvu-studio-making-a-shirt/)。未使用 IMVU 的模型、衣橱文件、品牌素材或音频。

## 角色

- 0.4.9 使用 [Google GNM](https://github.com/google/GNM) 的头部与人体网格作为制作基础，按 [Apache 2.0](public/studio/GNM-LICENSE.txt) 分发修改后的数据。绮遇在 Blender 中定制了角色比例、五官、眉睫、发型和表情，并重新处理颈部接缝、骨骼权重和衣柜适配。修改说明保存在两个 `.vlt` 角色包里。离线版和 Windows 安装版附有 `THIRD-PARTY.txt`。
- 项目用 [角色导出工具](tools/blender/live) 从定稿工程生成角色数据。HumanForge / MakeHuman 仍用于衣物适配、动作骨架和旧存档的体型控制。玩家无需下载 GNM 或联网推理。

- [HumanForge](https://github.com/abdulrehman043/humanforge) 0.9.0 的运行时代码使用 MIT 许可。其随附授权中将 [MPFB](https://github.com/makehumancommunity/mpfb2)、[MakeHuman 系统素材](https://www.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 和采用的社区发型列为 CC0。完整的作者、许可和来源清单见[第三方声明](docs/THIRD-PARTY.txt)。
- 从 0.4.0 起，[Blender 制作脚本](tools/blender)以基础骨架、网格和项目的剪裁数据为起点，制作角色体型、五官雕形、发丝曲线、眉睫、胡须、皮肤微表面、服装、鞋袜、饰品和动作。可编辑工程及回导范围见[制作流程](docs/blender.md)。游戏读取[运行数据](public/studio/wardrobe.vlt)，用 Three.js 对齐每位玩家的体型、耳朵和五官，补充缝线、领片、发丝与妆容。
- [图标](public/velvet.svg) 由本项目绘制，使用 resvg 生成多尺寸 Windows 图标和 PNG。试衣间按钮使用 Lucide 图标。
- 0.4.4 的[海岸衣橱](docs/models.md#海岸衣橱参考)使用项目服装版型、原创棕榈叶纹和 Blender 建模的配饰。参考照片及第三方游戏画面不随游戏分发。咖啡杯与腕表等小件的制作脚本为 [carry.py](tools/blender/carry.py)。
- [历史版本](https://github.com/HeGuanhao/Velvet-Companion/tree/v0.4.8/docs/media)中 0.4.4 的六张 GIF 与 1080p 无声合集均使用本项目的试衣间和角色渲染器。演示使用测试存档和模拟的桌面消息，背景与字幕在本地绘制，工作等待时间有缩短。视频由 Blender 视频序列编辑器输出。
- 首尔选款与自由取景版的八款眼镜和六款包袋分别由 [optics.py](tools/blender/optics.py) 与 [bags.py](tools/blender/bags.py) 建模。斜挎包的肩带在[换装时](src/sling.js)按服装、体型与动作生成。眼影、腮红和鼻梁晒红由[妆容着色器](src/powder.js)绘制。取景与商城动图来自本项目试衣间的实际操作，另加光标和操作提示。
- 0.4.7 首尔系列的八套服装在已有角色版型上制作，包含 [16 件独立单品](src/seoulEdit.js)、[衣褶与叠层](src/foldedLayers.js)、[立体零件](src/editDetails.js)及[分区材质](src/editFinish.js)。[款式参考页](docs/models.md#首尔系列第二辑)仅供设计时观察剪裁与配色。游戏内预览图由本项目场景渲染，不分发选款图册中的照片或第三方服装模型。
- 0.4.8 的室内全景光照、AgX 显示查找表、织物和面部贴图在 Blender 中生成。开衫分件、缎面裙片、人体细分、静置垂坠与材质均可用[制作脚本](tools/blender)重新生成。[0.4.8 演示](https://github.com/HeGuanhao/Velvet-Companion/blob/v0.4.8/docs/showcase.md)由 0.4.7 和 0.4.8 发布前的 WebGL 画面同机位录制。画面按相同的动作时刻取样，动图抽帧并缩短了时长。
- `docs/media` 中的角色图、动图和演示来自本项目 WebGL 画面。0.4.1 的 30 秒无声对比和图册用相同镜头分别渲染 0.4.0 与 0.4.1，封面与字幕在本机排版。0.4.0 的演示包含游戏内试衣间操作、按帧渲染的角色特写及桌面交互示意，标题和桌面背景在本地绘制。0.3.2 的演示和 0.4.0 的 10 秒眉眼特写无声。0.3.3 至 0.4.0 的试衣间演示使用游戏内原创配乐《午后窗边》。
- [发型图鉴](docs/hairstyles.md)和[剪裁与服饰参考](docs/models.md#造型参考)列出了公开参考链接。图册只收录本项目的渲染结果。首尔衣橱的八款服装参考见[款式表](docs/models.md#首尔衣橱参考)，图册中的参考链接由玩家主动打开。设计时观察了 [ZEPETO 服装绑定指南](https://docs.zepeto.me/studio-guide/3d-rigging-clothing)的权重示例和[恋与深空官方画廊](https://deepspace.papegames.com/gallery?type=img)中的人像构图。发行内容未包含这些游戏的模型、人物或图像。
- 桌面窗口使用 [Microsoft Edge WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/platforms/wpf)，分发包中含对应许可和声明。

## 试衣间

[《午后窗边》](public/audio/afternoon-window.mp3) 是为绮遇制作的原创巴萨诺瓦器乐曲，由 OpenAI Sound 生成。游戏使用剪辑和处理过循环接点的本地双声道版本，时长约 2 分 05 秒。

0.4.0 的[试衣间背景](public/atelier.png)由 [Blender 场景脚本](tools/blender/showroom.py)生成。拱窗、纱帘、沙发、衣架和窗外楼景均在本地建模，用 Cycles 离线渲染为 2880 × 1800 的 PNG。桌面模式不显示背景。

### 往期版本

0.3.4 及之前使用的旧背景由内置图像生成工具生成。为方便查阅，保留旧版提示词。

```text
Use case: stylized-concept. Asset type: a polished environmental background plate for a premium 3D fashion and dress-up game. Create a wide 16:10 LANDSCAPE image of an unoccupied stylish Parisian fashion stylist's dressing room, seen straight on, soft warm and luminous at late afternoon. A chic feminine adult aesthetic. It will go BEHIND an interactive 3D model, so there must be absolutely NO PEOPLE, no silhouettes and no mannequins anywhere.
Composition is important: the central-left third (from x=20% to x=47%) should be airy, light warm ivory, with a quiet sheer translucent cream floor-length drape softly diffusing the light over a very tall nearly floor-to-ceiling French arch window; graceful narrow folds, some soft sky and hazy cream Paris apartment rooftops through glass in the distance. The sun is coming from the upper left casting diagonal soft patterns of light over the room and floor. Bottom 28% of the image is open uncluttered warm light oak herringbone parquet FLOOR, visible across the entire frame, soft shadows on it. On the FAR LEFT along the edge place a pretty, low dusty blush velvet tufted curved sofa with a pale pillow, an end table with a vase of airy soft pink peonies partly cropped out. To the RIGHT of the airy window, x=55% and further right, a warm ivory paneled wall with decorative Parisian wall molding, a large gold-framed arched floor mirror leaning against the wall, a simple slim aged brass clothing rack displaying a few delicate blush, black and ivory designer clothes on hangers, and a few cream hat boxes on the ground. Very polished high-end 3D environment art, photorealistic materials, subtly dreamy diffused sunlight, soft pastel tones with rich shadow detail, lived-in quiet luxury decor, coherent realistic architecture. Horizon is about mid-height. Soft depth of field. No heavy haze, no strong contrast, avoid blown out light. No UI, no letters, no watermark, no graphic overlays, no text, no illustration borders.
```
