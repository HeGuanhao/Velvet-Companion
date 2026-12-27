# Windows 安装包、存档与更新

## 构建

Windows 10 或 11 x64 需要 .NET Framework 4.8、PowerShell、Node.js 22 和 [Edge WebView2 运行时](https://developer.microsoft.com/microsoft-edge/webview2/)。在项目根目录执行以下命令。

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

[build.ps1](../desktop/build.ps1) 生成离线页面、游戏目录和本机购买规则，编译 WPF 窗口并把页面摘要嵌入 EXE。构建工具首次使用时会下载固定版本的 WebView2 SDK 和 NSIS，校验 SHA-256 后在 `.work` 缓存。无需安装完整的 Visual Studio。

[setup.ps1](../desktop/setup.ps1) 从 `package.json` 获取三段版本号。Windows 安装包为 `release/Velvet-Setup-<版本>-x64.exe`，对应哈希写入 `release/SHA256SUMS.txt`。[体积检查](../desktop/check-size.ps1) 要求安装包小于 500,000,000 字节，安装目录大小只作报告。运行时由系统提供，缺少 WebView2 时向导提供微软官方下载入口。

## 安装、升级、卸载

[Velvet.nsi](../desktop/Velvet.nsi) 使用 [NSIS](https://nsis.sourceforge.io/Docs/Chapter4.html) 为当前用户安装。默认目录为 `%LOCALAPPDATA%\Programs\Velvet Companion`，可用「浏览」更改位置。首次安装只勾选「创建桌面快捷方式」，「登录 Windows 时自动启动」默认关闭。完成页预先勾选「打开绮遇」，静默安装不会打开游戏。原目录升级时沿用上次的桌面快捷方式和自启选择。

- 向导不再提供开始菜单选项。旧版登记过的开始菜单快捷方式，只有在目标仍指向本次安装的 `Velvet.exe` 且没有额外参数时才会清理。用户替换过的快捷方式会保留。
- Windows「已安装的应用」登记在当前用户的 `Software\Microsoft\Windows\CurrentVersion\Uninstall\VelvetCompanion`，包含版本、安装路径、图标、常规与静默卸载命令。
- 程序仍在运行时，先从托盘退出。旧解压目录和无关文件不接管。已安装的程序需要原路径覆盖升级，更换目录前先卸载。
- 升级先准备完整文件，再替换程序。出现锁定或只读文件时，保留可重试的状态。卸载按清单移除应用文件、选中的快捷方式和本应用的开机启动项，保留玩家数据及其他文件。
- [test-setup.ps1](../desktop/test-setup.ps1) 重新生成使用临时注册表键、独立安装路径和快捷方式位置的测试包。覆盖中文和空格路径、默认选项、重复安装、损坏与占用、重新选择快捷方式、卸载和重装。测试不触碰玩家实际安装记录。

## 旧版数据与保护范围

Windows 版沿用 `%LOCALAPPDATA%\VelvetCompanion\WebView` 和 `https://velvet.local`。首次打开时，[profile.js](../src/profile.js) 读取旧桌面版的角色、商城与搭档记录。[ProfileRules.cs](../desktop/ProfileRules.cs) 按当前目录检查格式、范围和商品，保留旧版已穿搭单品、收藏上衣及已购套装。旧程序运行期间新增的数据不会持续同步。网页开发版另用所在浏览器的本地存储。

[GameSession.cs](../desktop/GameSession.cs) 在本机计算价款、发放奖励、核查已购款和请求版本。新衣服或动作上线必须重建 [profile-rules.js](../tools/profile-rules.js) 输出，正常 Windows 构建会自动完成。

桌面互动奖励与签到、打工分别结算。在桌宠窗口单击且没有发生拖动时，原生端才会发出一次性点击凭据，有效期 5 秒。客户端返回凭据后，原生端核对当前搭档、存档版本、本地日期和上次到账时间。两人共享每天 20 枚的上限，单次 1 枚，最少间隔 30 秒。跨日仍保留这段间隔。主档写入成功后页面才显示「+1」。在 [game.js](../src/game.js) 的 `petReward` 里可调整每日上限和间隔，重建 Windows 程序后生效。网页试衣间没有发奖入口。

[ProfileStore.cs](../desktop/ProfileStore.cs) 使用 [Windows 当前用户数据保护](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.protecteddata?view=netframework-4.8.1)。主档为 `Saves\profile.dat`，镜像为 `Saves\profile.bak`，迁移标记为 `Saves\imported.v1`。写入先落临时文件并刷盘，再原子替换。主档已写成但镜像写入失败时，提示备份暂不可用，避免重复结算。

启动时从有效版本中选较新的修复副本。已经迁移后若没有可用副本，客户端会进入只读预览。遇到此情况先退出并备份整个数据目录，检查登录账户、磁盘空间与文件权限。不要删除迁移标记。本地校验减少误改、损坏和重复提交的影响，无法阻止同权限程序、改动客户端、完整回滚或本机时间变化。

## 检查真实窗口

完成 `npm.cmd run windows` 或 `npm.cmd run setup` 后可执行 `npm.cmd run test:migration`。[迁移测试](../desktop/test-migration.ps1) 在 `.work` 中新建独立目录，用 [WebView2 测试程序](../tests/LegacyMigration.cs) 在旧版同源页面写入模拟的两套造型、单品和工作记录，再启动本次构建的游戏。首次核对受保护存档，接着更改旧记录，重新启动并检查没有二次导入。日志和截图留在运行时显示的测试目录中。

测试用 `--check` 在工作目录下建立独立的 `test-profile` 和 `test-saves`，不会修改真实玩家档案。以下命令可以重复执行，分别检查首次启动和恢复搭档。用 `check.log` 和 `check-*.png` 核对选人、右键横拖、互动、坐姿、切换搭档、返回试衣间和鞋履镜头。 在全新的测试档上使用 `--check --check-coins` 可模拟连续两次点击。`test-migration.ps1` 在二次启动时执行这项测试，核对实际余额只增加 1 枚。

```powershell
$work = New-Item -ItemType Directory -Force -Path .work\native-check
$app = (Get-Item -LiteralPath .\release\Velvet\Velvet.exe).FullName
$test = Start-Process -FilePath $app -WorkingDirectory $work.FullName -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
if ($test.ExitCode -ne 0) { throw '桌面版检查失败' }
Get-Content -LiteralPath .work\native-check\check.log -Tail 10
```

## 发布安装包

从旧安装版升级请先退出托盘应用，再装回原目录。旧解压版请使用同一 Windows 账户，安装到独立目录，首次启动时检查已导入的造型和进度。安装器没有 Authenticode 证书，系统可能提示未知发布者。仅提供安装包时，旧版客户端仍按原有签名策略检查更新。

在对应版本的 GitHub Release 草稿中放入安装包与 `SHA256SUMS.txt`。演示视频和 `Velvet-Hair-<版本>.html` 单独提供。核对标签与构建版本、附件大小和摘要，检查安装、卸载、恢复存档以及 README 下载链接。图册可在开发服务的 `/tools/hairbook.html` 重新生成。

## 后续更新

[Updater.cs](../desktop/Updater.cs) 的检查流程区分两种发布方式。默认启动后在后台检查，用户可在右键菜单关闭。离线也能使用本地游戏。

1. 若最新正式版只有安装器，程序核对官方仓库的版本标签、附件名称、状态与大小。GitHub API 连接失败时，会先尝试直连签名清单。仅当官方仓库对清单明确返回 404 时，才用 `HEAD` 核对 `/releases/latest` 的正式版本标签及对应安装包的大小。此路径只提供版本提示。手动检查时可由玩家选择打开发布页，不会自动执行安装包。
2. 若发布含 `velvet-update.json`，优先进入原有验签流程。程序验证内置公钥签名、版本、摘要、包大小、文件清单和 EXE 版本。更新压缩包 `Velvet-Windows-x64.zip` 单独受 96 MiB 限制。更新缓存位于 `%LOCALAPPDATA%\VelvetCompanion\Updates`，从安装目录运行 `Velvet.exe --base` 可跳过本次更新。

用 `desktop/test-updates.ps1 -Installer` 离线测试安装包提示、重定向与异常响应。当最新发行版仅提供安装器时，加上 `-Online` 可模拟 REST 限流并核对真实的发布页与附件响应头。

自动更新清单需使用与 [UpdateKey.xml](../desktop/UpdateKey.xml) 对应的原发布身份。发布者在已有该身份的环境运行 `desktop/sign.ps1` 和 `desktop/test-updates.ps1 -Release -Launch`，再将清单与匹配的压缩包放在同一个正式版本。在没有原签名身份的环境保留安装包发布方式。不要替换原公钥，不要提交私钥、令牌、存档或个人资料。清单签名和 Windows Authenticode 属于不同用途。
