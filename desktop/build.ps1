param([switch]$TestBuild)
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
$wv='.work\webview2'
if (!(Test-Path -LiteralPath "$wv\lib\net462\Microsoft.Web.WebView2.Wpf.dll")) {
  New-Item -ItemType Directory -Force -Path $wv | Out-Null
  curl.exe -fsSL -o .work\webview2.zip https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3351.48/microsoft.web.webview2.1.0.3351.48.nupkg
  if($LASTEXITCODE) {throw 'WebView2 SDK not found'}
  if ((Get-FileHash .work\webview2.zip -Algorithm SHA256).Hash -ne 'AD98E9D951361E62B6EDC137273EC1787242C5C28539C1A101F98A1E07D060F9') {throw 'WebView2 SDK hash mismatch'}
  tar -xf .work\webview2.zip -C $wv
  if($LASTEXITCODE) {throw 'WebView2 SDK extraction failed'}
}
$dest=if($TestBuild){'.work\native-check'}else{'release\Velvet'}
New-Item -ItemType Directory -Force -Path "$dest\assets" | Out-Null
node tools/icon.js
if ($LASTEXITCODE) {throw 'Icon build failed'}
node tools/portable.js
if ($LASTEXITCODE) { throw 'Could not build the assets' }
Copy-Item -LiteralPath preview\THIRD-PARTY.txt -Destination $dest -Force
Copy-Item -LiteralPath desktop\README.txt -Destination "$dest\README.txt" -Force
Copy-Item -LiteralPath preview\Velvet.html -Destination "$dest\assets" -Force
Copy-Item -LiteralPath "$wv\lib\net462\Microsoft.Web.WebView2.Wpf.dll","$wv\lib\net462\Microsoft.Web.WebView2.Core.dll","$wv\runtimes\win-x64\native\WebView2Loader.dll" -Destination $dest -Force
Copy-Item -LiteralPath "$wv\LICENSE.txt" -Destination "$dest\WebView2-LICENSE.txt" -Force
Copy-Item -LiteralPath "$wv\NOTICE.txt" -Destination "$dest\WebView2-NOTICE.txt" -Force
$flags=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001',"/out:$dest\Velvet.exe",'/r:System.dll','/r:System.Core.dll','/r:System.Xaml.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll',"/r:$framework\WPF\PresentationFramework.dll","/r:$framework\WPF\PresentationCore.dll","/r:$framework\WPF\WindowsBase.dll","/r:$dest\Microsoft.Web.WebView2.Core.dll","/r:$dest\Microsoft.Web.WebView2.Wpf.dll")
node tools/profile-rules.js
if ($LASTEXITCODE) {throw 'Could not build the wardrobe rules'}
$assetHash=(Get-FileHash -LiteralPath "$dest\assets\Velvet.html" -Algorithm SHA256).Hash.ToLowerInvariant()
$version = (Get-Content package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') {throw 'Invalid version'}
@"
using System.Reflection;
[assembly:AssemblyTitle("Velvet")]
[assembly:AssemblyProduct("Velvet Companion")]
[assembly:AssemblyDescription("Velvet 3D")]
[assembly:AssemblyVersion("$version.0")]
[assembly:AssemblyFileVersion("$version.0")]
internal static class BuildInfo {
    internal const string AssetHash = "$assetHash";
}
"@ | Set-Content -LiteralPath .work\Version.cs -Encoding UTF8
$flags+='/win32icon:desktop\velvet.ico','/r:System.IO.Compression.dll','/r:System.Runtime.Serialization.dll','/r:System.Xml.dll','/resource:desktop\UpdateKey.xml,Velvet.UpdateKey'
$flags+='/r:System.Security.dll','/r:System.Web.Extensions.dll','/resource:.work\rules.json,Velvet.Rules'
$flags+='/resource:desktop\UpdateKeyV2.xml,Velvet.UpdateKeyV2'
& "$framework\csc.exe" @flags 'desktop\Velvet.cs' 'desktop\WebViewCheck.cs' 'desktop\Updater.cs' 'desktop\SignedSetup.cs' 'desktop\ProfileStore.cs' 'desktop\ProfileRules.cs' 'desktop\GameSession.cs' '.work\Version.cs'
if($LASTEXITCODE) {throw 'C# build failed'}
Get-Item -LiteralPath "$dest\Velvet.exe"
