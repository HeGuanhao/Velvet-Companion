[CmdletBinding()]
param([switch]$SkipBuild,[string]$TestId,[switch]$SignUpdate)
if ($TestId -and $SignUpdate) {throw 'Only release builds may be signed.'}
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$version=(Get-Content -LiteralPath package.json -Encoding UTF8 -Raw|ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version' }
if ($TestId -and $TestId -notmatch '^[a-f0-9]{32}$') {throw 'Invalid isolated build identifier'}
if (!$SkipBuild) {& "$PSScriptRoot\build.ps1"}
$folder='release\Velvet'
$exe=Get-Item -LiteralPath "$folder\Velvet.exe"
if ($exe.VersionInfo.FileVersion -ne "$version.0") { throw 'Rebuild the game before creating setup' }
# The offline installation guide is part of the payload, even with -SkipBuild.
$guide=Get-Content -LiteralPath "$folder\README.txt" -Raw -Encoding UTF8
if (!$guide.Contains("Velvet $version ") -or !$guide.Contains("Velvet-Setup-$version-x64.exe")) {
  throw 'Update desktop/README.txt with the release version and rebuild the game.'
}
$compiler='.work\nsis-3.13\makensis.exe'
$tools='.work\nsis-tools.zip'
# https://github.com/nsis-dev/scoop-nsis/blob/master/bucket/nsis-3.13.json
$digest='BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'
if (!(Test-Path -LiteralPath $tools)) {
  curl.exe --retry 2 -fsSL -o $tools 'https://downloads.sourceforge.net/project/nsis/NSIS%203/3.13/nsis-3.13.zip'
  if ($LASTEXITCODE) {throw 'Could not fetch NSIS tools'}
}
if ((Get-FileHash -LiteralPath $tools -Algorithm SHA256).Hash -ne $digest) {throw 'NSIS digest mismatch'}
# Extract the command-line compiler, headers, resources, stubs and the two
# Unicode plugins actually used by Velvet.nsi. No COM registration plugin
# or ANSI plugin is needed by this per-user installer.
$members=@(
  'nsis-3.13/COPYING','nsis-3.13/makensis.exe','nsis-3.13/nsisconf.nsh',
  'nsis-3.13/Bin/makensis.exe','nsis-3.13/Bin/zlib1.dll',
  'nsis-3.13/Contrib','nsis-3.13/Include','nsis-3.13/Stubs',
  'nsis-3.13/Plugins/x86-unicode/nsDialogs.dll','nsis-3.13/Plugins/x86-unicode/System.dll'
)
tar.exe -xf $tools -C .work @members
if ($LASTEXITCODE) {throw 'Cannot extract NSIS tools'}
node tools/setup-art.js
if ($LASTEXITCODE) {throw 'Cannot render header'}
$kb=[math]::Ceiling((Get-ChildItem -LiteralPath $folder -Recurse -File | Measure-Object -Property Length -Sum).Sum/1024)
$dest="release\Velvet-Setup-$version-x64.exe"
$flags=@('/V3','/WX','/INPUTCHARSET','UTF8',"/DVERSION=$version","/DAPP_KB=$kb")
if($TestId){
  $flags+="/DTESTID=$TestId"
  $dest=".work\SetupTest-$TestId.exe"
} elseif(Test-Path -LiteralPath 'release\velvet-setup-v2.json') {
  # Do not leave a stale signature next to a different unsigned rebuild.
  Remove-Item -LiteralPath 'release\velvet-setup-v2.json'
}
& $compiler @flags 'desktop\Velvet.nsi'
if ($LASTEXITCODE) {throw 'Could not build Windows installer'}
& "$PSScriptRoot\check-size.ps1" -GameFolder $folder -Installer $dest
if(!$TestId){
  $hash=(Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash.ToLowerInvariant()
  $checksums=@("$hash  $(Split-Path -Leaf $dest)")
  if($SignUpdate) {
    & "$PSScriptRoot\sign.ps1" -Installer
    $signatureHash=(Get-FileHash -LiteralPath release\velvet-setup-v2.json -Algorithm SHA256).Hash.ToLowerInvariant()
    $checksums+="$signatureHash  velvet-setup-v2.json"
  }
  $checksums | Set-Content -LiteralPath release\SHA256SUMS.txt -Encoding ASCII
}
Get-Item -LiteralPath $dest
