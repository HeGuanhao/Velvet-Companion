param([switch]$Online,[switch]$Launch,[switch]$Release,[switch]$Api,[switch]$Installer)
if($Api){$Online=$true}
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
New-Item -ItemType Directory -Force -Path .work | Out-Null
$flags=@('/nologo','/target:exe','/platform:x64','/optimize+','/codepage:65001','/out:.work\UpdateTests.exe',
    '/r:System.dll','/r:System.Core.dll','/r:System.IO.Compression.dll','/r:System.Runtime.Serialization.dll','/r:System.Xml.dll',
    '/resource:desktop\UpdateKey.xml,Velvet.UpdateKey')
& "$framework\csc.exe" @flags 'desktop\Updater.cs' 'tests\UpdateTests.cs'
if($LASTEXITCODE) {throw 'Test build failed'}
$folder=if ($Release -or $Online) {'release'} else {'.work\signed'}
$flags=@($folder)
if($Installer) {$flags+='--installer'}
if($Launch) {$flags+='--launch'}
if($Online) {$flags+='--online'}
if($Api) {$flags+='--api'}
& .\.work\UpdateTests.exe @flags
if($LASTEXITCODE) {throw 'Update tests failed'}
