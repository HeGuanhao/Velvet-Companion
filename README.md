# 绮遇 Velvet

和伊芙、祁川一起试穿、拍照。选好造型，把喜欢的 3D 搭档放到 Windows 桌面。

本项目的定制建模全部由 GPT-6.3 Astra 使用 JavaScript 和 Three.js 完成。人体底模和形变数据来自 HumanForge / MakeHuman，画面由 WebGL 2 实时渲染。详见[模型制作说明](docs/models.md)和[素材来源](ASSETS.md)。

**[下载 Windows 64 位安装包 · v0.3.1](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Setup-0.3.1-x64.exe)**　·　[60 秒实机演示](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Gameplay.mp4)　·　[离线发型图册](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Hair-0.3.1.html)　·　[发行记录与校验值](https://github.com/HeGuanhao/Velvet-Companion/releases/tag/v0.3.1)

[![绮遇 0.3.1 实机预览，点击查看完整视频](docs/media/gameplay.gif)](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Gameplay.mp4)

视频为 1080p、30 帧无声演示。第 10 至 13 秒可对比祁川的耳型与鬓角。试衣间展示实际操作，造型对照和桌面段使用游戏渲染器与演示背景。

## 安装与升级

1. 下载 `Velvet-Setup-0.3.1-x64.exe`。从 0.3.0 升级时，先右击托盘图标选择「退出绮遇」，再运行安装包，沿用原安装目录。
2. 选择安装目录。首次安装默认创建桌面和开始菜单快捷方式，可分别取消。登录 Windows 时自动启动默认关闭。
3. 启动「绮遇 Velvet」，选择伊芙或祁川。已有桌面搭档的用户会直接回到上次的角色。

**从解压版升级**时，请使用原 Windows 账户，将程序装到独立文件夹。第一次启动会尝试导入旧桌面版的本机造型、金币、收藏、已购内容与工作进度。旧存档里正在穿的单品和收藏的上衣会保留使用资格。确认数据后再整理旧程序，旧版后续的改动不会再次合并。

支持 Windows 10 / 11 x64，需要 .NET Framework 4.8、[Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) 和支持 WebGL 2 的显卡。此版本未使用 Windows 代码签名证书，系统可能提示未知发布者。请从项目发行页获取安装包，可用 PowerShell 的 `Get-FileHash` 对照 [SHA256SUMS.txt](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/SHA256SUMS.txt)。

## 桌面操作

| 操作 | 效果 |
| --- | --- |
| 单击搭档 | 依次触发挥手、点头微笑、比耶、指尖比心、抚胸致意、眨眼、回头和转身展示 |
| 左键拖动 / 滚轮 | 移动位置 / 调整大小 |
| 按住右键左右拖动 | 左右各可转约 77°。松开后分别记住两位角色的朝向 |
| 短按右键 | 打开菜单，可复位角度、切换搭档、改变姿势、签到打工或退出 |
| 右击搭档或托盘图标，选「打开试衣间」 | 拖动可连续旋转，滚轮切换镜头。点「保存造型」留在试衣间，点「放到桌面」保存并返回 |

## 捏脸和发型

![伊芙的清冷五官与冷莓妆，祁川的清俊五官与松影卷烫](docs/media/portraits.jpg)

- 伊芙可从明艳、清冷、柔和三种五官开始，祁川可选清俊、英挺、温润。套用预设会保留妆容、耳朵、发型和穿搭。脸型、轮廓、眉眼、鼻子和嘴唇都能继续细调。
- 12 款眉形支持改眉色和浓度。唇色、腮红和眼影各有颜色与浓度控制。调整耳朵大小、朝向和耳垂时，鬓角和耳饰会跟着移动。切到左侧或右侧，可近看耳廓上方的头发。
- 男款 11 种，女款 10 种。发型页可一键看正面、左右侧、背面和发顶。选择主色和副色，切换混色、挑染或渐变，再拖动占比与蓬松度。

**v0.3.1 发型对照**　[30 秒竖屏视频](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Hair-Compare-0.3.1.mp4)　·　[同机位前后对照图](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Compare-0.3.1.png)

对比祁川的分缝微卷、三七侧分、侧分刘海和伊芙的飒爽高马尾，可以看到分缝处露出的额头变少了。转到侧后方，男款短发从耳后斜向后颈收边，束发沿后脑的弧度汇入发结。

[离线发型图鉴](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.1/Velvet-Hair-0.3.1.html)包含 399 张实机图。下载后用浏览器打开，选「看鬓角与耳型」，切换小耳、默认耳型和大耳，再点「耳周特写」。图鉴单独下载，不占安装包空间。另有[逐款说明和造型参考](docs/hairstyles.md)。

## 衣橱与配色

| 角色 | 上衣 | 下装 | 可试的搭配 |
| --- | ---: | ---: | --- |
| 伊芙 | 12 | 9 | 海盐学院衫配风琴褶裙、蔷薇花呢配高腰阔腿裤、疾风短外套配双线运动裤 |
| 祁川 | 10 | 8 | 正装外套配修身西裤、学院棒球服配靛蓝原牛、海湾翻领衫配双褶百慕大裤 |

可以按休闲、正装、运动、夏日等风格筛选，也可直接找短裤、长裤、裙装、修身或阔腿版型。勾选「已拥有」只看可直接穿出门的款式。两位角色都能选用 5 双鞋、3 款耳饰和 3 款项链。

![西装平驳领、礼服戗驳领与短外套拼袖](docs/media/tailoring.jpg)

**同款换色免费。** 例如给「正装外套」套用雾蓝，再选「领带」，输入 `#A94A62`。外套、衬衫和驳领会保留原来的颜色。「取自穿搭」可以复用整套造型中的颜色。色号旁的还原按钮只恢复当前区域，「原配」恢复这一件衣服的整套出厂颜色。

不同衣服会显示各自可调的部位，如礼服领结、棒球服袖身、牛仔车线和工装贴袋。印花按款式和图案组合切换。点「收藏当前上衣」可给每位角色各保存 24 件设计。

![同一体型侧后方对照，修身西裤、垂感阔腿裤、机能工装裤和弧线束脚裤](docs/media/trousers.jpg)

## 动作和拍照

支持 8 种定格姿势，包括街拍定格、席地小憩、闲庭漫步和回眸大片。角色会呼吸、眨眼、转移视线和调整重心，工作时也有待机动作。裙装坐下时会调整坐姿、裙摆内衬和镜头俯角。选好动作和机位，点相机可导出纯色背景 PNG。

![穿风琴褶裙的伊芙与穿学院棒球服的祁川坐下互动](docs/media/poses.jpg)

<details>
<summary>查看五双鞋的近景</summary>

![工装靴、牛津鞋、雕花鞋和两双运动鞋](docs/media/shoes.jpg)

</details>

## 试穿与金币

基础发型、初始服装和五双鞋直接可用。其他发型和衣服可免费试穿，打开「试穿清单」可勾选要买的单品，确认后才扣游戏币。也能点「取消试穿」撤回。解锁按款式计算，同一件衣服可重复穿搭。商城另有套装印花、动作和体型预设。

两位搭档共享金币和购买记录，造型和收藏分开保存。开局有 100 枚金币，每日签到可领 80 枚。一次只能接一份工作，离开游戏后仍会计时，回来点「领取」结算。游戏无需充值。

| 工作 | 时长 | 报酬 |
| --- | ---: | ---: |
| 咖啡店帮手 | 30 秒 | 60 枚 |
| 杂志拍摄 | 5 分钟 | 180 枚 |
| 时装秀走台 | 1 小时 | 480 枚 |

## 存档、更新与卸载

- Windows 版将数据保存在 `%LOCALAPPDATA%\VelvetCompanion`。退出游戏后可备份整个目录。保留旧版的 `WebView` 文件夹，以及 `Saves` 中的主档、备份和迁移标记。
- 主档损坏时会尝试从有效备份恢复。两份均无法验证时进入只读预览，请先备份并核对 Windows 账户和文件权限。存档受当前用户保护，跨账户复制可能无法读取。离线保护无法杜绝本机回滚或有权限的程序修改。
- 本次升级请手动运行 0.3.1 安装包。右键菜单可检查更新，也可关闭「启动时自动检查更新」。仅提供安装包的版本需要手动安装，程序不会静默运行下载的 EXE。
- 先退出游戏，在 Windows「设置 → 应用 → 已安装的应用」或「应用和功能」中找到「绮遇 Velvet」卸载。也可运行安装目录中的 `Uninstall.exe`。卸载移除游戏程序、快捷方式与开机启动项，保留本机个人存档和设置。更换安装目录时先卸载再重装。

## 开发与扩展

发型和衣物细节由 JavaScript 生成三维几何，Three.js 和 GLSL 负责发丝、材质与渲染。Vite 打包前端，WPF 与 WebView2 提供 Windows 桌面窗口。安装 Node.js 22 后，在 PowerShell 中运行以下命令。

```powershell
git clone https://github.com/HeGuanhao/Velvet-Companion.git
Set-Location Velvet-Companion
npm.cmd ci --legacy-peer-deps
npm.cmd run dev
```

| 命令 | 用途 |
| --- | --- |
| `npm.cmd test` | 测试游戏币、试穿、装配、遮挡、姿势与互动 |
| `npm.cmd run build` | 生成网页版本 `dist` |
| `npm.cmd run portable` | 生成离线调试页面 `preview/Velvet.html` |
| `npm.cmd run windows` | 构建 Windows 应用 |
| `npm.cmd run setup` | 构建 Windows 安装包及校验文件 |
| `npm.cmd run test:profile` / `npm.cmd run test:setup` | 测试本机存档和隔离安装流程 |
| `npm.cmd run test:migration` | 构建 Windows 应用后，检查 0.2.0 存档导入与二次启动 |

浏览器试衣间使用独立的浏览器存档。透明窗口、托盘、受保护的存档和更新检查由 Windows 版提供。

[模型与新增衣物指南](docs/models.md)　·　[Windows 构建与发布](docs/windows.md)　·　[素材与许可](ASSETS.md)　·　[第三方声明](docs/THIRD-PARTY.txt)
