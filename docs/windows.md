# Windows 构建和更新

## 本地构建

使用 Windows x64、.NET Framework 4.8、Node.js 22、PowerShell 和 WebView2 运行时。在项目根目录执行以下命令。

```powershell
npm.cmd ci --legacy-peer-deps
npm.cmd test
npm.cmd run windows
```

`desktop/build.ps1` 首次构建会下载固定版本的 WebView2 SDK，核对 SHA-256 后解压到本地构建缓存。脚本把游戏资源打进单个 HTML，编译 WPF 程序，复制所需运行库和许可。直接运行 `release/Velvet/Velvet.exe` 即可试玩。构建不需要发布私钥。

要检查原生窗口，在项目根目录运行以下命令。测试使用独立的 `test-profile`，在测试目录生成日志和透明背景截图。

```powershell
.\desktop\build.ps1 -TestBuild
Push-Location .work\native-check
try {
    $test = Start-Process -FilePath .\Velvet.exe -ArgumentList '--check' -WindowStyle Hidden -PassThru -Wait
    if ($test.ExitCode -ne 0) { throw '桌面版检查失败' }
    Get-Content -LiteralPath check.log -Tail 10
} finally { Pop-Location }
```

## 更新如何生效

1. `Velvet.exe` 启动时先检查本机已准备好的新版。当前版本能打开后，默认在后台获取 GitHub 最新正式版的 [velvet-update.json](https://github.com/HeGuanhao/Velvet-Companion/releases/latest/download/velvet-update.json)。右键菜单可以关闭自动检查，也可以手动触发。
   如果常规链接连接失败，程序会尝试从 [GitHub Releases API](https://docs.github.com/en/rest/releases/assets#get-a-release-asset) 查找同一仓库、同一文件名的公开发行附件。备用入口使用相同的验签和包校验流程，不需要账号或访问令牌。
2. 更新器用程序内置的发布公钥验证清单。签名内容由格式、三段版本号、字节数和小写 SHA-256 摘要组成，每项以换行符结束。代码使用 [RSA.VerifyData](https://learn.microsoft.com/dotnet/api/system.security.cryptography.rsa.verifydata?view=netframework-4.8.1) 和 SHA-256。签名用于验证本项目的发布清单，与 Windows 的 Authenticode 代码签名分开。
3. 只有版本号更高时才会取对应 `v版本号` 标签的 `Velvet-Windows-x64.zip`。下载限制为 96 MiB，只接受指定 GitHub HTTPS 主机。程序核对大小、摘要、九个固定文件名和 EXE 版本，再写入本地独立版本目录。
4. 下次启动时，原程序重新验证缓存和展开的文件，找到可用的新版本后启动它。首次运行会记录尝试状态。若未能成功加载界面，再运行原程序时将跳过失败版本。确认问题已解决后可手动检查更新以重试。
5. 更新缓存位于 `%LOCALAPPDATA%\VelvetCompanion\Updates`。需要临时跳过更新时从原解压目录执行 `.\Velvet.exe --base`。浏览器版不包含 Windows 更新器。

## 发布者操作

官方更新需要与 [UpdateKey.xml](../desktop/UpdateKey.xml) 匹配的签名身份。私钥由 Windows 当前用户的数据保护机制保存在项目目录之外。请妥善保管发布身份，切勿提交私钥、密钥备份、令牌、存档或个人资料。请勿为已有客户端直接替换公钥，旧客户端将无法验证新清单。

1. 更新 `package.json` 和锁文件中的版本号，完成游戏与原生窗口测试。
2. 在有签名身份的发布环境执行以下命令。

```powershell
npm.cmd run windows
.\desktop\sign.ps1
.\desktop\test-updates.ps1 -Release -Launch
```

3. 使用与清单一致的版本标签，例如 `v0.2.0`。在同一个 GitHub Release 草稿中上传 `release/Velvet-Windows-x64.zip` 和 `release/velvet-update.json`，确认文件摘要后再发布为正式版本。README 的完整版演示链接还需要同名的 `Velvet-Gameplay.mp4`。
4. 通过 `.\desktop\test-updates.ps1 -Online -Launch` 从[最新版本下载入口](https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases)取回文件，和本地发布文件逐字节比对，在隔离目录演练升级、损坏拒绝、启动和失败回退。使用 `.\desktop\test-updates.ps1 -Api` 可专门检查公开 API 下载入口。

独立发行其他版本时，需要先修改更新来源和应用数据目录，并建立自己的发布公钥与私钥。`desktop/sign.ps1 -Initialize` 仅在未配置签名身份且没有现存公钥时执行，不能用于替换已发布版本的密钥。
