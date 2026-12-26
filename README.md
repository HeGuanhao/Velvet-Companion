# 绮遇 Velvet

**选一位 3D 搭档，搭出喜欢的造型，再把角色放到 Windows 桌面。**

[下载 Windows 64 位试玩包](https://github.com/HeGuanhao/Velvet-Companion/releases/latest/download/Velvet-Windows-x64.zip)　·　[观看 60 秒玩法视频](https://github.com/HeGuanhao/Velvet-Companion/releases/latest/download/Velvet-Gameplay.mp4)　·　[版本与更新记录](https://github.com/HeGuanhao/Velvet-Companion/releases)

[![绮遇玩法预览，点击打开完整视频](docs/media/gameplay.gif)](https://github.com/HeGuanhao/Velvet-Companion/releases/latest/download/Velvet-Gameplay.mp4)

视频展示了从选人到返回桌面的过程。使用游戏引擎逐帧录制，桌面壁纸为演示画面，打工等待时间已剪短。视频无声。

## 第一次玩

1. 下载并完整解压 `Velvet-Windows-x64.zip`，双击其中的 **`Velvet/Velvet.exe`**。保留同目录下的 DLL 和 `assets` 文件夹。
2. 选择伊芙或祁川。选完以后，桌面只留下角色。单击人物会依次触发挥手、点头微笑和转身。拖动可以移动，滚轮可以缩放。
3. 右击人物或托盘图标，选「打开试衣间」。可以切换男女角色、横向拖动旋转，或用滚轮改变镜头。换好后点「放到桌面」，下次启动会恢复这位搭档。
4. 右键菜单还能直接进入「签到、打工和商城」、让搭档坐下、切换姿势或退出游戏。

需要 Windows 10 或 11 x64、.NET Framework 4.8、[Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) 和支持 WebGL 2 的显卡。试玩版 EXE 未使用 Windows 代码签名证书，系统可能显示未知发布者提示。请从上方项目发行页下载。

## 造型和拍照

| 想试什么 | 在试衣间这样做 |
| --- | --- |
| 捏脸 | 在脸型、眉眼、鼻子、嘴唇中调节 22 项参数，还可以换肤色。点「眉眼」切换 8 款瞳色，或自选颜色。 |
| 发型 | 女款 9 种，男款 10 种。试试大波浪、高马尾、中分、微分碎盖、三七分和背头，还可以调整发色与蓬松度。 |
| 体型 | 调节胖瘦、腰围、耳朵大小。男生还可用「倒三角」调整肩腰比例。 |
| 穿搭 | 男女各有 6 件上衣。女款 5 件下装，男款 4 件下装，另有 5 双鞋。两人均可独立挑选 3 款耳饰和 3 款项链。 |
| 自制上衣 | 选内置版型、颜色与图案，点「收藏当前上衣」。每位角色可在本机保存 24 件设计。 |
| 拍照 | 选动作和镜头后，点右上角相机保存纯色背景 PNG。支持撤销上一步和还原初始造型。 |

![男女角色、发丝与面料近景](docs/media/portraits.jpg)

五双鞋各有独立配色和材质。工装靴有金属鞋眼和齿底，牛津鞋用窄鞋头和叠层鞋跟，焦糖色皮鞋带翼纹雕花，两双运动鞋用网眼、绒面拼片和橡胶外底。

![工装靴、牛津鞋、雕花鞋和运动鞋近景](docs/media/shoes.jpg)

「自在站立」「镜头招呼」「封面侧影」「街拍定格」「席地小憩」「回眸大片」是六个定格姿势。呼吸、眨眼和点击互动会持续播放动画。坐下时，穿长裤会屈起单膝，穿短裤或铅笔裙会改用并腿侧坐。

![席地小憩、街拍定格和镜头招呼](docs/media/poses.jpg)

## 签到、打工和商城

开局有 **100 枚金币**，按设备本地日期每天签到可领 80 枚。两位搭档共享金币和已购内容，造型与设计分别保存。一次只能派出一位搭档，离开游戏后工作仍会计时。回来后点击「领取」结算。

| 工作 | 时长 | 报酬 |
| --- | ---: | ---: |
| 咖啡店帮手 | 30 秒 | 60 枚 |
| 杂志拍摄 | 5 分钟 | 180 枚 |
| 时装秀走台 | 1 小时 | 480 枚 |

第一次签到后就能兑换「夜幕星光」或「蔷薇花园」。买套装会同时解锁男女两套搭配和对应印花。也能兑换「回眸大片」动作与「秀场」体型，已购内容可重复使用。

## 存档与更新

- 游戏无需注册。造型、设计和进度保存在本机当前用户的 `%LOCALAPPDATA%\VelvetCompanion\WebView`。移除这个目录可能丢失存档。手动换版本时请解压到单独的文件夹，保留存档目录。
- 桌面版默认在启动后向 GitHub 检查新版。下载前验证发布清单签名，下载后校验文件大小、摘要和包内文件，验证通过后下次启动生效。离线时可以继续玩。
- 右键菜单提供「检查更新」和「启动时自动检查更新」开关。如新版首次启动失败，关闭后再次启动原来解压的程序会尝试回到可用版本。也可运行 `Velvet.exe --base` 直接打开原版并跳过本次自动检查。
- 金币、商品和收藏均保存在本机。试玩版无需充值。

## 开发与扩展

项目使用 Three.js、HumanForge 和 Vite，Windows 桌面窗口使用 WPF 与 WebView2。仓库包含运行所需的人体、服装、贴图和缩略图。

安装 Node.js 22 后，在 PowerShell 中运行以下命令。浏览器打开终端打印的本机地址即可进入试衣间。

```powershell
git clone https://github.com/HeGuanhao/Velvet-Companion.git
Set-Location Velvet-Companion
npm.cmd ci --legacy-peer-deps
npm.cmd run dev
```

[模型与衣柜资源指南](docs/models.md)介绍了角色、发型、服装和贴图的文件位置与生成方式。

| 命令 | 用途 |
| --- | --- |
| `npm.cmd run dev` | 本地运行浏览器试衣间 |
| `npm.cmd test` | 检查经济系统、造型、服装、鞋履和骨骼姿势 |
| `npm.cmd run build` | 生成 `dist` 网页版 |
| `npm.cmd run portable` | 生成可离线打开的 `preview/Velvet.html` |
| `npm.cmd run tailor` | 从基础套装重新生成上衣、下装和分件清单 |
| `npm.cmd run icon` | 从图标源文件生成多尺寸 ICO 和 PNG |
| `npm.cmd run windows` | 构建 `release/Velvet/Velvet.exe`，首次构建下载并校验 WebView2 SDK |

浏览器版可以捏脸、试穿和体验日常玩法，使用单独的浏览器存档。透明置顶、托盘和自动更新由 Windows 版提供。

- 角色预设见 [looks.js](src/looks.js)。[portrait.js](src/portrait.js) 在脸部细分网格并传递表情和骨骼权重。[filaments.js](src/filaments.js) 根据镜头距离切换发丝密度。
- 身体和衣物共用 [fit.js](src/fit.js) 中的形变规则。女款腰头按腰部截面调整，衣物下的皮肤有遮罩，坐姿铅笔裙有单独的修型。新服装需要导入身体顶点引用、权重、遮罩和缩略图，再更新 [catalog.js](src/catalog.js) 和 [打包清单](tools/portable.js)。
- [footwear.js](src/footwear.js) 用鞋楦截面生成鞋面、鞋底、鞋带和金属件，按脚部骨骼定位。[textiles.js](src/textiles.js) 负责面料和印花。
- 在 [poses.js](src/poses.js) 中增加姿势或互动，通过 [game.js](src/game.js) 的商品表关联套装、体型和动作。新体型与动作都需用两位角色试穿。
- [装配测试](tests/fit.js) 覆盖 2,430 组体型与穿搭、14,580 次姿势检查和 1,458 次互动检查，抽查骨骼变换、腰头间距、袜口覆盖与鞋底跟随。

更多信息见[素材与许可](ASSETS.md)、[第三方声明](docs/THIRD-PARTY.txt)和 [Windows 构建与发布说明](docs/windows.md)。
