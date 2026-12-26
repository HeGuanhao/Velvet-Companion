$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
node tools/profile-rules.js
if ($LASTEXITCODE) {throw 'Could not build the catalogue'}
$flags=@('/nologo','/target:exe','/platform:x64','/codepage:65001','/out:.work\ProfileTests.exe',
    '/r:System.dll','/r:System.Core.dll','/r:System.Security.dll','/r:System.Web.Extensions.dll',
    '/resource:.work\rules.json,Velvet.Rules')
& "$framework\csc.exe" @flags 'desktop\ProfileRules.cs' 'desktop\ProfileStore.cs' 'desktop\GameSession.cs' 'tests\ProfileTests.cs'
if($LASTEXITCODE) {throw 'Profile test build failed'}
& '.work\ProfileTests.exe'
if($LASTEXITCODE) {throw 'Profile tests failed'}
