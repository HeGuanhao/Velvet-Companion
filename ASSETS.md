# 视觉及素材记录

游戏以成熟比例、可旋转的 3D 社交换装角色为方向。参考了 [IMVU 官方的角色自定义介绍](https://support.imvu.com/support/solutions/articles/154000196753-what-is-an-avatar-and-how-can-i-customize-it-) 和 [IMVU Studio 服装制作教程](https://create.imvu.com/articles/studio/imvu-studio-making-a-shirt/)。未使用 IMVU 的模型、衣橱文件、品牌素材或音频。

## 角色

- [HumanForge](https://github.com/abdulrehman043/humanforge) 0.9.0 的运行时代码使用 MIT 许可。其随附授权中将 [MPFB](https://github.com/makehumancommunity/mpfb2)、[MakeHuman 系统素材](https://www.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) 和采用的社区发型列为 CC0。完整的作者、许可和来源清单见[第三方声明](docs/THIRD-PARTY.txt)。
- 项目在本地处理脸部网格、妆容、发束、耳饰、项链和服装分件。衣物使用程序生成的面料细纹。鞋款基于本项目绘制的鞋楦截面，以几何方式制作鞋面、鞋底、缝线、鞋眼和鞋带，保留来自基础模型的袜子与小腿过渡。
- [图标](public/velvet.svg) 由本项目绘制，使用 resvg 生成多尺寸 Windows 图标和 PNG。试衣间按钮使用 Lucide 图标。
- `docs/media` 的角色、鞋履、姿势图片和动图均从本项目的 WebGL 画面导出。发行版视频为游戏画面逐帧录制，演示壁纸和标题以网页样式绘制，未录制个人桌面，也未使用音乐。
- 桌面窗口使用 [Microsoft Edge WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/platforms/wpf)，分发包中含对应许可和声明。

## 试衣间

public/atelier.png 由内置图像生成工具生成。此图只出现在试衣间，桌面模式不显示背景。最终提示词如下。

```text
Use case: stylized-concept. Asset type: a polished environmental background plate for a premium 3D fashion and dress-up game. Create a wide 16:10 LANDSCAPE image of an unoccupied stylish Parisian fashion stylist's dressing room, seen straight on, soft warm and luminous at late afternoon. A chic feminine adult aesthetic. It will go BEHIND an interactive 3D model, so there must be absolutely NO PEOPLE, no silhouettes and no mannequins anywhere.
Composition is important: the central-left third (from x=20% to x=47%) should be airy, light warm ivory, with a quiet sheer translucent cream floor-length drape softly diffusing the light over a very tall nearly floor-to-ceiling French arch window; graceful narrow folds, some soft sky and hazy cream Paris apartment rooftops through glass in the distance. The sun is coming from the upper left casting diagonal soft patterns of light over the room and floor. Bottom 28% of the image is open uncluttered warm light oak herringbone parquet FLOOR, visible across the entire frame, soft shadows on it. On the FAR LEFT along the edge place a pretty, low dusty blush velvet tufted curved sofa with a pale pillow, an end table with a vase of airy soft pink peonies partly cropped out. To the RIGHT of the airy window, x=55% and further right, a warm ivory paneled wall with decorative Parisian wall molding, a large gold-framed arched floor mirror leaning against the wall, a simple slim aged brass clothing rack displaying a few delicate blush, black and ivory designer clothes on hangers, and a few cream hat boxes on the ground. Very polished high-end 3D environment art, photorealistic materials, subtly dreamy diffused sunlight, soft pastel tones with rich shadow detail, lived-in quiet luxury decor, coherent realistic architecture. Horizon is about mid-height. Soft depth of field. No heavy haze, no strong contrast, avoid blown out light. No UI, no letters, no watermark, no graphic overlays, no text, no illustration borders.
```
