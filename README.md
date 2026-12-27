# 绮遇 Velvet

和伊芙、祁川一起试穿、拍照。选好造型，把喜欢的 3D 搭档放到 Windows 桌面。

**[下载绮遇 0.3.4 · Windows 64 位安装包 · 17.57 MB](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Setup-0.3.4-x64.exe)**　·　[更新说明](https://github.com/HeGuanhao/Velvet-Companion/releases/tag/v0.3.4)　·　[安装包校验值](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/SHA256SUMS.txt)

[![绮遇 0.3.4 首尔衣橱，祁川穿周五松领衬衫，伊芙穿黑金花呢外套。点击看 48 秒实机演示](docs/media/studio-034.jpg)](docs/media/studio-034.mp4)

[观看 48 秒实机演示](docs/media/studio-034.mp4)　·　[下载 1080p 视频](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Studio-0.3.4.mp4)　·　[下载首尔衣橱图册](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Seoul-034.html)　·　[试听《午后窗边》](public/audio/afternoon-window.mp3)

0.3.4 新增「首尔」系列。视频第 4 秒演示按图搭配，第 12 秒对比衬衫的收袖和网织衫的腰线，第 24 秒开始展示伊芙的四套新装。第 36 秒可以看到花呢外套换色、撤销和试穿清单。

<details>
<summary>往期实机演示与造型手册（0.3.3、0.3.2）</summary>

[0.3.3 试衣间的午后](docs/media/studio-033.mp4)　·　[下载 1080p 视频](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.3/Velvet-Studio-0.3.3.mp4)

第 4 秒看「夜幕星光」试穿，第 12 秒看袖身印花，第 17 秒看「蔷薇花园」。第 24 秒开始对比「松影卷烫」的近景、半身和全身。第 35 秒看桌宠挥手时掉落的金币。

[![绮遇 0.3.2 实机片段，点击观看一分钟演示](docs/media/gameplay.gif)](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Gameplay.mp4)

[一分钟游戏实机](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Gameplay.mp4)　·　[18 秒看服装细节](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Wardrobe-0.3.2.mp4)　·　[56 秒看 21 款发型](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Styles-0.3.2.mp4)　·　[31 页造型手册（PDF）](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Lookbook-0.3.2.pdf)

一分钟演示从三七侧分和鬓角开始。第 16 秒看上、下眼影分色，第 26 秒看西装配色，第 33 秒对比拼袖和裤型，第 41 秒看试穿与解锁，第 52 秒看桌面转身。0.3.2 的视频为无声实机画面，可与手册单独下载。

</details>

项目的定制建模署名为 GPT-6.3 Astra。发型、服装和饰品使用 JavaScript 与 Three.js 制作，人体底模和形变数据来自 HumanForge / MakeHuman，画面由 WebGL 2 实时渲染。详见[模型制作说明](docs/models.md)和[素材来源](ASSETS.md)。

## 安装与升级

**从 0.3.3 或更早版本升级，需要手动安装一次。** 旧版无法识别新的安装包签名。先从托盘菜单选择「退出绮遇」，再运行上方的安装包，沿用原 Windows 账户和安装目录。0.3.4 正式安装版可以在游戏内接收后续签名更新。

1. 运行安装包。首次安装可点「浏览」选择安装位置。
2. 首次安装只预选「创建桌面快捷方式」，可按需勾选「登录 Windows 时自动启动」。安装器不创建开始菜单快捷方式。原目录升级时沿用桌面快捷方式与自启偏好。
3. 完成页默认勾选「打开绮遇」。首次进入时选择伊芙或祁川，已有桌面搭档的用户会回到上次的角色。

**从解压版升级**时，请使用原 Windows 账户，将程序装到独立文件夹。第一次启动会尝试导入旧桌面版的本机造型、金币、收藏、已购内容与工作进度。旧存档里正在穿的单品和收藏的上衣会保留使用资格。确认数据后再整理旧程序，旧版后续的改动不会再次合并。

支持 Windows 10 / 11 x64，需要 .NET Framework 4.8、[Microsoft Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/) 和支持 WebGL 2 的显卡。此版本未使用 Windows 代码签名证书，系统可能提示未知发布者。下载后可用 PowerShell 运行 `Get-FileHash .\Velvet-Setup-0.3.4-x64.exe`，将输出的 SHA-256 与[本版校验文件](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/SHA256SUMS.txt)对照。

## 桌面操作

| 操作 | 效果 |
| --- | --- |
| 单击搭档 | 依次触发挥手、点头微笑、比耶、指尖比心、抚胸致意、眨眼、回头和转身展示。满足间隔时还会掉落 1 枚金币 |
| 左键拖动 / 滚轮 | 移动位置 / 调整大小 |
| 按住右键左右拖动 | 左右各可转约 77°。松开后分别记住两位角色的朝向 |
| 短按右键 | 打开菜单，可复位角度、切换搭档、改变姿势、签到打工或退出 |
| 右击搭档或托盘图标，选「打开试衣间」 | 拖动可连续旋转，滚轮切换镜头。点「保存造型」留在试衣间，点「放到桌面」保存并返回 |

试衣间会循环播放原创巴萨诺瓦《午后窗边》。点击上方音符可以静音或调节音量，默认音量为 32%。偏好保存在本机。窗口最小化或返回桌面时暂停，再次进入试衣间会接着播放。

## 捏脸和发型

![伊芙的清冷五官与冷莓妆，祁川的清俊五官与松影卷烫](docs/media/portraits.jpg)

- 伊芙可从明艳、清冷、柔和三种五官开始，祁川可选清俊、英挺、温润。套用预设会保留妆容、耳朵、发型和穿搭。脸型、轮廓、眉眼、鼻子和嘴唇都能继续细调。
- 在「捏脸」里调整下颌线清晰度、耳朵大小、朝向和耳垂。鬓角和耳饰会随耳型变化。切到左侧或右侧，可近看耳廓上方的头发。
- 12 款眉形支持改眉色和浓度。上眼影、下眼影、唇色和腮红能分别选色、调浓度。载入旧造型时保留原眼影，下眼影的初始浓度为零。
- 男款 11 种，女款 10 种。发型页可一键看正面、左右侧、背面和发顶。选择主色和副色，切换混色、挑染或渐变，再拖动占比与蓬松度。

缩到全身或桌面大小时，卷发内层和刘海末端会保留更多细丝。[桌宠原尺寸对照](docs/media/desktop-scale-033.png)展示两种窗口大小。下面的对照图把头部区域等大展示，便于比较发际线和分缝。[祁川 11 款对照](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.3/Velvet-Hair-QiChuan-Scale.png)　·　[伊芙 10 款对照](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.3/Velvet-Hair-Eve-Scale.png)

[![男 11 松影卷烫、男 03 微分碎盖、男 02 弧线中分、女 01 轻柔长发缩放前后对照](docs/media/hair-scale-033.png)](docs/media/hair-scale-033.png)

伊芙的轻柔长发在眉上保留薄刘海，锁骨层次卷在脸侧逐层收薄，侧分长发用几缕短发跨过肩头。祁川的三七侧分从居中的美人尖向两侧分开，自然短发改为松散的美式前刺。旧造型、已购款式和发色继续使用原有编号。

[![伊芙的轻柔长发、法式大波浪和侧分长发，点击观看发型转身展示](docs/media/hairstyles-032.jpg)](docs/media/hairstyles-032.mp4)

[转身视频](docs/media/hairstyles-032.mp4)每 8 秒展示一组三款发型。第 32 秒开始是祁川的刘海、侧分、背头和前刺。[按款名查看造型参考](docs/hairstyles.md)。

[0.3.2 离线发型图鉴（HTML）](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Hair-0.3.2.html)包含 399 张实机图。下载后用浏览器打开，在「四面总览」选一款发型，切换九个角度，再点「看鬓角与耳型」比较小耳、默认耳型和大耳。

## 衣橱与配色

| 角色 | 上衣 | 下装 | 可试的搭配 |
| --- | ---: | ---: | --- |
| 伊芙 | 16 | 12 | 海盐学院衫配风琴褶裙、蔷薇花呢配高腰阔腿裤、疾风短外套配双线运动裤 |
| 祁川 | 14 | 8 | 正装外套配修身西裤、学院棒球服配靛蓝原牛、海湾翻领衫配双褶百慕大裤 |

可以按休闲、正装、运动、夏日等风格筛选，也可直接找短裤、长裤、裙装、修身或阔腿版型。勾选「已拥有」只看可直接穿出门的款式。两位角色都能选用 5 双鞋、3 款耳饰和 3 款项链。

「体型」里可以分别调整胸围、腰围、大腿和小腿粗细。换装后可切到坐姿或叉腰，旋转角色检查衣领、袖口和下摆。

### 首尔衣橱

进入「上衣 → 首尔」试穿一件上衣，点「按图搭配」即可换上推荐的下装及主色。发型、鞋履和下装的分区配色会保留。可撤销这一步，也可以只买上衣或下装。确认试穿清单后才扣金币，解锁后换色免费。

| 祁川 | 推荐下装 | 伊芙 | 推荐下装 |
| --- | --- | --- | --- |
| 01 夜行机车衣 | 修身西裤 | 01 月蚀斜肩衫 | 月蚀叠片裙 |
| 05 周五松领衬衫 | 垂感阔腿裤 | 04 黑金花呢外套 | 学院箱褶裙 |
| 09 雾蓝水洗夹克 | 靛蓝原牛 | 05 香槟飘带上衣 | 香槟束腰裙 |
| 11 奶油网织衫 | 垂感阔腿裤 | 08 樱桃格纹衫 | 学院箱褶裙 |

[祁川四套实拍](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Seoul-QiChuan.png)　·　[伊芙四套实拍](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Seoul-Eve.png)　·　[64 张实机图册](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Seoul-034.html)

用浏览器打开离线图册，可对比正面、侧面、背面和动作。[男 05 与男 11 同步转身](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Fit-360.html)使用同一体型和镜头，拖动任一角色即可旋转两件上衣，切换叉腰可观察袖肘和侧缝。

另有[西装、衬衫与礼服领口对照](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Tailoring-0.3.4.png)和[夹克、开衫与短袖对照](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.4/Velvet-Knit-0.3.4.png)。

### 套装的袖身印花

「夜幕星光」的星星和「蔷薇花园」的花瓣沿着袖筒排布。试穿时切到「半身」，拖动角色转到侧面，可以看清图案怎样从肩头延伸到前臂。

[![左列为 0.3.2 的侧面，中列为 0.3.3 同一角度，右列为新版屈肘效果](docs/media/sleeves-033.png)](docs/media/sleeves-033.png)

### 0.3.2 的三件上衣

[![祁川穿学院棒球服、叠穿开衫和疾速短夹克的实机对照，点击看转身视频](docs/media/menswear-032.jpg)](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Wardrobe-0.3.2.mp4)

| [细节视频](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Wardrobe-0.3.2.mp4) | 款式 | 试穿时可以看 |
| --- | --- | --- |
| 0–6 秒 | 学院棒球服 | 前领中央开浅 V，后领跟随颈部转动。斜口袋有两片凸起的嵌线，袋口和车线沿同一条斜线排布。 |
| 6–12 秒 | 叠穿开衫 | 白色袖条上下边缘平行，叉腰时跟着前臂转动。 |
| 12–18 秒 | 疾速短夹克 | 拼色与红色滚边从左右肩头延伸到袖口，拉链沿门襟接到下摆。 |

换成「街拍定格」或「席地小憩」，可以看弯肘后的袖条和手腕收口。伊芙的「流线运动衫」也使用了相同的拼袖处理。

<details>
<summary>展开看前后领口、口袋和两侧袖纹</summary>

[![棒球服前后领口和斜插袋、开衫袖条、短夹克拼袖和拉链的十二张实机近照](docs/media/menswear-details-032.png)](https://github.com/HeGuanhao/Velvet-Companion/releases/download/v0.3.2/Velvet-Menswear-032.png)

</details>

### 面料与配色

![西装平驳领、礼服戗驳领与短外套拼袖](docs/media/tailoring.jpg)

**同款换色免费。** 例如给「正装外套」套用雾蓝，再选「领带」，输入 `#A94A62`。外套、衬衫和驳领会保留原来的颜色。「取自穿搭」可以复用整套造型中的颜色。色号旁的还原按钮只恢复当前区域，「原配」恢复这一件衣服的整套出厂颜色。

不同衣服会显示各自可调的部位，如礼服领结、棒球服袖身、牛仔车线和工装贴袋。印花按款式和图案组合切换。点「收藏当前上衣」可给每位角色各保存 24 件设计。

![同一体型侧后方对照，修身西裤、垂感阔腿裤、机能工装裤和弧线束脚裤](docs/media/trousers.jpg)

## 动作和拍照

支持 8 种定格姿势，包括街拍定格、席地小憩、闲庭漫步和回眸大片。角色会呼吸、眨眼、转移视线和调整重心，工作时也有待机动作。裙装坐下时会调整坐姿、裙摆内衬和镜头俯角。选好动作和机位，点相机可导出纯色背景 PNG。

![伊芙穿风琴褶裙坐下，祁川穿学院棒球服比耶](docs/media/poses.jpg)

<details>
<summary>查看五双鞋的近景</summary>

![工装靴、牛津鞋、雕花鞋和两双运动鞋](docs/media/shoes.jpg)

</details>

## 试穿与金币

**互动金币自动入账。** 单击桌宠可得 1 枚，间隔 30 秒后再次点击可再得 1 枚。看到「+1」就收到了，无需捡取。两位搭档每天合计最多 20 枚，跨午夜仍需满足间隔。连点时互动照常播放，拖动、旋转、缩放和待机不会发奖。在「日常商城」的余额下方可以查看今日进度和倒计时。

![绮遇桌宠挥手回应，金币掉落后显示加一，商城显示已获得的金币](docs/media/pet-coin-033.png)

打开「日常商城」，点商品旁的「预览」。两位搭档都能试穿「夜幕星光」「蔷薇花园」，还能预览「回眸大片」动作和「秀场」体型。可切换角色、转身、拉近镜头。点「退出预览」或按 Esc 后，恢复原搭配和普通试穿清单。预览不扣金币，也不会覆盖保存的造型。

[![祁川在商城预览夜幕星光，余额 100 金币仍可试穿标价 120 金币的套装](docs/media/shop-033.png)](docs/media/shop-033.png)

点价格后还要确认支付，购买一次两位搭档都能使用。基础发型、初始服装和五双鞋直接可用。衣橱里的其他发型和服装也能免费试穿，打开「试穿清单」勾选要买的单品，确认后才扣游戏币。点「取消试穿」可以撤回。

两位搭档共享金币和购买记录，造型和收藏分开保存。开局有 100 枚金币，每日签到可领 80 枚。一次只能接一份工作，离开游戏后仍会计时，回来点「领取」结算。游戏无需充值。

| 工作 | 时长 | 报酬 |
| --- | ---: | ---: |
| 咖啡店帮手 | 30 秒 | 60 枚 |
| 杂志拍摄 | 5 分钟 | 180 枚 |
| 时装秀走台 | 1 小时 | 480 枚 |

## 存档、更新与卸载

- Windows 版将数据保存在 `%LOCALAPPDATA%\VelvetCompanion`。退出游戏后可备份整个目录。保留旧版的 `WebView` 文件夹，以及 `Saves` 中的主档、备份和迁移标记。
- 主档损坏时会尝试从有效备份恢复。两份均无法验证时进入只读预览，请先备份并核对 Windows 账户和文件权限。存档受当前用户保护，跨账户复制可能无法读取。离线保护无法杜绝本机回滚或有权限的程序修改。
- 正式安装版默认在启动时检查更新。发现受信任的新版后，游戏会下载并校验安装包，正常退出时在原目录安装。右键菜单可取消勾选「自动下载更新，退出时安装」。
- 要立刻更新，先保存造型，再点「检查更新」。准备就绪后选「是」会安装并重新打开游戏，选「否」会在正常退出时安装，选「取消」可暂缓。网络中断或校验失败时可继续用现有版本。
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
| `powershell.exe -File desktop/test-updates.ps1 -Installer` | 离线验证版本识别、限流回退及异常响应处理 |
| `powershell.exe -File desktop/test-updates.ps1 -SignedSetup` | 发布者核对签名清单、本地安装包和下载缓存 |

浏览器试衣间使用独立的浏览器存档。透明窗口、托盘、受保护的存档和更新检查由 Windows 版提供。

生成当前版本的图鉴时，启动开发服务器并打开 `/tools/hairbook.html`。等待各角度渲染完毕，点击「保存离线图鉴」。生成的 HTML 可直接在浏览器中离线打开。

[模型与新增衣物指南](docs/models.md)　·　[Windows 构建与发布](docs/windows.md)　·　[素材与许可](ASSETS.md)　·　[第三方声明](docs/THIRD-PARTY.txt)
