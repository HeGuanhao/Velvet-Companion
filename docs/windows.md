# Windows 安装包、存档与更新

## 构建

Windows 10 或 11 x64 需要 .NET Framework 4.8、PowerShell、Node.js 22 或 24 和 [Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。在项目根目录执行以下命令。

```powershell
npm.cmd ci --legacy-peer-deps
npm.cmd test
npm.cmd run build
npm.cmd run test:profile
npm.cmd run setup
npm.cmd run test:migration
.\desktop\test-updates.ps1 -Installer
npm.cmd run test:setup
```

普通编译直接读取仓库中的 `public/studio/wardrobe.vlt` 和 `public/atelier.png`。如需更换 Blender 资源，请先完成[模型制作与验证](blender.md)，再构建程序。若从 PowerShell 7 启动脚本时找不到 `Get-FileHash`，可在 Windows PowerShell 5.1 窗口中运行上述命令，避免子进程继承其他版本的模块路径。

[build.ps1](../desktop/build.ps1) 生成离线页面、游戏目录和本机购买规则，编译 WPF 窗口并把页面摘要嵌入 EXE。构建工具首次使用时会下载固定版本的 WebView2 SDK 和 NSIS，校验 SHA-256 后在 `.work` 缓存。无需安装完整的 Visual Studio。

[setup.ps1](../desktop/setup.ps1) 从 `package.json` 获取三段版本号。Windows 安装包为 `release/Velvet-Setup-<版本>-x64.exe`，对应哈希写入 `release/SHA256SUMS.txt`。[体积检查](../desktop/check-size.ps1) 要求安装包小于 500,000,000 字节，安装目录大小只作报告。运行时由系统提供，缺少 WebView2 时向导提供微软官方下载入口。

## 安装、升级、卸载

[Velvet.nsi](../desktop/Velvet.nsi) 使用 [NSIS](https://nsis.sourceforge.io/Docs/Chapter4.html) 为当前用户安装。默认目录为 `%LOCALAPPDATA%\Programs\Velvet Companion`，可用「浏览」更改位置。首次安装只勾选「创建桌面快捷方式」，「登录 Windows 时自动启动」默认关闭。完成页预先勾选「打开绮遇」，普通静默安装不会打开游戏。用户选择立即更新并重启时，游戏会在更新成功后打开。原目录升级时沿用上次的桌面快捷方式和自启选择。勾选桌面图标时，安装器会用新的程序路径、工作目录和图标覆盖已有快捷方式。在桌面手动恢复的绮遇快捷方式也会被识别。

- 向导不再提供开始菜单选项。旧版登记过的开始菜单快捷方式，只有在目标仍指向本次安装的 `Velvet.exe` 且没有额外参数时才会清理。用户替换过的快捷方式会保留。
- Windows「已安装的应用」登记在当前用户的 `Software\Microsoft\Windows\CurrentVersion\Uninstall\VelvetCompanion`，包含版本、安装路径、图标、常规与静默卸载命令。
- 程序仍在运行时，先从托盘退出。旧解压目录和无关文件不接管。已安装的程序需要原路径覆盖升级，更换目录前先卸载。
- 升级先准备完整文件，再替换程序。出现锁定或只读文件时，保留可重试的状态。卸载按清单移除应用文件、选中的快捷方式和本应用的开机启动项，保留玩家数据及其他文件。
- [test-setup.ps1](../desktop/test-setup.ps1) 重新生成使用临时注册表键、独立安装路径和快捷方式位置的测试包。覆盖中文和空格路径、默认选项、重复安装、损坏与占用、重新选择快捷方式、卸载和重装。测试还使用临时密钥模拟签名升级，核对退出安装、立即重开和更新前后的安装选项。测试不触碰玩家实际安装记录。

## 旧版数据与保护范围

0.4.9 保留原有角色编号、捏脸参数、解锁状态与分区配色。旧档缺少肩宽、胯宽、上臂粗细、前臂粗细或手掌大小时，按新角色的默认比例显示。旧档缺少胡须设置时按无须显示。新版定妆可以先试用，满意后再保存。模型几何已经改变，相同数值的外观会与旧版有差别。旧档没有眼镜、包袋或腕表字段时，按未佩戴处理。耳饰和项链沿用原有的开关和款式。保存时仅接受当前配饰目录中的款式。腮红和眼影的样式字段缺失时沿用自然画法，颜色和浓度仍从原造型读取。

兼职进度与搭档关联。接单时记录角色编号、工作种类和结束时间。两位搭档共享打工穿搭偏好 `game.workwear`，旧存档默认穿工作服（`uniform`）。选择「我的穿搭」（`own`）后，用当前角色的日常造型配合工作动作和道具，暂时收起手持包。偏好可在工作期间修改，保留原有计时和报酬。启动或回到桌面时从造型副本生成工作外观，工作服和临时动作不会写入日常造型，也不改变单品购买状态。到期恢复日常造型，领取报酬后才能接下一单。

Windows 版沿用 `%LOCALAPPDATA%\VelvetCompanion\WebView` 和 `https://velvet.local`。首次打开时，[profile.js](../src/profile.js) 读取旧桌面版的角色、商城与搭档记录。[ProfileRules.cs](../desktop/ProfileRules.cs) 按当前目录检查格式、范围和商品，保留旧版已穿搭单品、收藏上衣及已购套装。旧程序运行期间新增的数据不会持续同步。网页开发版另用所在浏览器的本地存储。

[GameSession.cs](../desktop/GameSession.cs) 在本机计算价款、发放奖励、核查已购款和请求版本。新衣服或动作上线必须重建 [profile-rules.js](../tools/profile-rules.js) 输出，正常 Windows 构建会自动完成。

桌面互动奖励与签到、打工分别结算。在桌宠窗口单击且没有发生拖动时，原生端才会发出一次性点击凭据，有效期 5 秒。客户端返回凭据后，原生端核对当前搭档、存档版本、本地日期和上次到账时间。两人共享每天 20 枚的上限，单次 1 枚，最少间隔 30 秒。跨日仍保留这段间隔。主档写入成功后页面才显示「+1」。在 [game.js](../src/game.js) 的 `petReward` 里可调整每日上限和间隔，重建 Windows 程序后生效。网页试衣间没有发奖入口。

[ProfileStore.cs](../desktop/ProfileStore.cs) 使用 [Windows 当前用户数据保护](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.protecteddata?view=netframework-4.8.1)。主档为 `Saves\profile.dat`，镜像为 `Saves\profile.bak`，迁移标记为 `Saves\imported.v1`。写入先落临时文件并刷盘，再原子替换。主档已写成但镜像写入失败时，提示备份暂不可用，避免重复结算。

启动时从有效版本中选较新的修复副本。已经迁移后若没有可用副本，客户端会进入只读预览。遇到此情况先退出并备份整个数据目录，检查登录账户、磁盘空间与文件权限。不要删除迁移标记。本地校验减少误改、损坏和重复提交的影响，无法阻止同权限程序、改动客户端、完整回滚或本机时间变化。

## 检查真实窗口

完成 `npm.cmd run windows` 或 `npm.cmd run setup` 后可执行 `npm.cmd run test:migration`。[迁移测试](../desktop/test-migration.ps1) 在 `.work` 中新建独立目录，用 [WebView2 测试程序](../tests/LegacyMigration.cs) 在旧版同源页面写入模拟的两套造型、单品和工作记录，再启动本次构建的游戏。首次核对受保护存档，接着更改旧记录，重新启动并检查没有二次导入。日志和截图留在运行时显示的测试目录中。

测试用 `--check` 在工作目录下建立独立的 `test-profile` 和 `test-saves`，不会修改真实玩家档案。以下命令可以重复执行，分别检查首次启动和恢复搭档。用 `check.log` 和 `check-*.png` 核对选人、右键横拖、互动、坐姿、切换搭档、返回试衣间和鞋履镜头。在全新的测试档上使用 `--check --check-coins` 可模拟连续两次点击。`test-migration.ps1` 在二次启动时执行这项测试，核对实际余额只增加 1 枚。

迁移测试两次启动都使用 `--check --check-small`。离屏试衣间最大为 880 × 650 逻辑像素，WebGL 画布最多 14.5 万像素，阴影贴图为 512 × 512。测试窗口始终留在屏幕外，转身、姿势、试穿、镜头和尺寸变化时按需重绘，互动时采样挥手动作。普通启动和单独的 `--check` 保留原画质与连续动画。

测试中的写入旧存档、首次启动、修改旧档、二次启动使用同一临时 WebView2 配置目录。每一步都会关闭自己的控件，等待该浏览器的 [BrowserProcessExited](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2environment.browserprocessexited) 事件。每个阶段的日志应有一行 `done release profile`。若浏览器异常退出或超时，停在该阶段报错。正常游戏不执行这段等待逻辑。

要在本机复现云端的软件渲染测试，先构建 Windows 程序，再运行以下命令。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\desktop\test-migration.ps1 -SoftwareRendering
```

脚本通过 [WebView2 初始化选项](../desktop/WebViewCheck.cs) 为同一测试目录中的旧版数据写入程序和游戏请求 WARP。实际使用的图形后端以输出中的 `renderer` 为准。云端运行机也可能使用 SwiftShader。测试等待角度显示与本机保存回执一致，验证姿势切换后的角度，检查 WebGL 状态、画布大小以及每次启动的 10 张网页截图。丢失渲染上下文、单色截图或检查未完成都会使预演失败。

每个进程仍有 300 秒上限。每隔 15 秒输出最近进度，单次脚本调用限时 45 秒，单次截图限时 60 秒。仅在软件渲染测试中，首次查询渲染器会等待首帧队列，最多 105 秒。WebGL 上下文丢失或渲染器名称为空都会导致检查失败。失败时先看末尾的阶段名称和耗时。测试目录中的 `first-check.log` 与 `second-check.log` 记录两次启动，首次截图另存至 `first-frames`，第二次截图保留在测试目录根部。预演不会上传模拟存档或浏览器缓存。

```powershell
$work = New-Item -ItemType Directory -Force -Path .work\native-check
$app = (Get-Item -LiteralPath .\release\Velvet\Velvet.exe).FullName
$test = Start-Process -FilePath $app -WorkingDirectory $work.FullName -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
if ($test.ExitCode -ne 0) { throw '桌面版检查失败' }
Get-Content -LiteralPath .work\native-check\check.log -Tail 10
```

## 游戏内更新

从 0.3.3 及更早版本升级到 0.4.9 需要手动运行一次安装包。旧版只认识早期的更新签名。原安装版先退出托盘里的绮遇，在同一账户下装回原目录。解压版请安装到独立目录，确认造型和进度已导入后再整理旧程序。

自 0.3.4 起的正式安装版可直接获取 0.4.9。右键菜单中的「自动下载更新，退出时安装」默认开启。安装版在启动时检查正式版。想立即安装时，先保存造型，再点「检查更新」或菜单中的安装并重启选项。选「是」会退出并在升级成功后重新打开，选「否」在正常退出时安装，选「取消」保留当前版本。断网可以离线玩。

1. [SignedSetup.cs](../desktop/SignedSetup.cs) 先从本项目的 `releases/latest/download/velvet-setup-v2.json` 读取清单。请求失败时尝试 GitHub Releases API。更新清单必须通过内置的 [v2 公钥](../desktop/UpdateKeyV2.xml) 验证。清单格式为 `velvet-win-setup-x64-v2`，签名覆盖格式、版本、字节数和 SHA-256。清单内容无效时停止更新。
2. 对于更高版本，程序先核对当前用户的安装登记、运行目录、版本和 `Velvet.install`。下载地址由固定仓库和已验证的版本号构成。安装包暂存到 `%LOCALAPPDATA%\VelvetCompanion\Updates\setup-v2.exe.part`，校验大小与内容后替换缓存。中断后下次检查会清理临时文件，完整缓存经重新核验后可以复用。
3. 启动安装前会再检查已安装版本和文件摘要。安装器等游戏退出后在原路径更新，保留快捷方式与自启偏好。上次更新未完成时，同一版本需手动点「检查更新」重试。安装成功后，新版首次运行会清理缓存和尝试标记。
4. 旧包更新仍由 [Updater.cs](../desktop/Updater.cs) 和 [原公钥](../desktop/UpdateKey.xml) 校验 `velvet-update.json` 与最大 96 MiB 的 `Velvet-Windows-x64.zip`。仅有普通安装包、没有受信任更新清单的版本只显示提示。

## 发布 Windows 版本

打包前一并更新 `package.json`、`package-lock.json` 与 [安装目录内的说明](../desktop/README.txt)。`setup.ps1` 会检查程序版本、说明里的版本和安装包名是否匹配。普通构建运行 `npm.cmd run setup`。正式版使用 [Windows 正式版工作流](https://github.com/HeGuanhao/Velvet-Companion/actions/workflows/release.yml)。发布人可在任意电脑登录项目所有者的 GitHub 账号操作，无须在该电脑保存密钥。

1. 先更新版本、安装说明、[本版说明](release.md) 和下载链接，提交到受保护的 `main`。
2. 在 Actions 里选「Windows 正式版」，选择 `main`，留空预演编号并运行。构建任务执行游戏与衣柜单元测试、网页构建、存档迁移、安装升级和卸载测试。修改角色、服装或姿势时另用 `npm.cmd test` 跑完整的试穿矩阵，耗时较长。独立签发任务在 `velvet-release-v3` 环境中使用托管身份，先核对原 v2 公钥，再签发和验证清单。环境名不改变更新协议。
3. 确认两个任务都成功，取本次运行页面的数字编号。再次运行同一工作流，填入该编号。工作流只接受项目所有者对同一提交的成功预演。提交变化或预演产物过期时请重新预演。
4. 发布任务不读取签名凭据。它复核预演产物，创建草稿，逐项比对 GitHub 记录的文件名、大小和 SHA-256，然后发布。请勿在预演后重新编译或替换附件。

保留[签名工具](../desktop/sign.ps1)在原签发电脑的本地兼容模式。切勿将私钥、口令、凭据或存档提交到仓库。应用更新签名与 Windows Authenticode 是两种机制，系统仍可能提示未知发布者。

| 文件 | 用途 |
| --- | --- |
| `Velvet-Setup-<版本>-x64.exe` | 手动安装和游戏内更新共用 |
| `velvet-setup-v2.json` | 客户端验证的签名清单，使用固定文件名 |
| `SHA256SUMS.txt` | 安装包和清单的 SHA-256 |

重新构建会使旧清单失效。发布前比较标签、安装包版本、字节数和校验值，再核对 README 里的下载、演示与图册链接。发布为最新正式版后，用下面两条命令核对公开下载和 API 两条路径。测试在独立目录中下载和校验，不会运行网络下载的安装程序。

```powershell
.\desktop\test-updates.ps1 -SignedSetup -Online
.\desktop\test-updates.ps1 -SignedSetup -Api
```
