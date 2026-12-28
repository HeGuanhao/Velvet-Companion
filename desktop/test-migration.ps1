$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$framework='C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
$game=(Get-Item -LiteralPath 'release\Velvet\Velvet.exe').FullName
$folder=Split-Path -Parent $game
$work=(New-Item -ItemType Directory -Path ('.work\migration-'+[guid]::NewGuid().ToString('N'))).FullName
$probe=Join-Path $work 'Migration.exe'
Write-Output "Testing only in $work"
foreach($name in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll','WebView2Loader.dll') {
    Copy-Item -LiteralPath (Join-Path $folder $name) -Destination $work
}
$flags=@('/nologo','/target:exe','/platform:x64','/codepage:65001',"/out:$probe",
    '/r:System.dll','/r:System.Core.dll','/r:System.Security.dll','/r:System.Web.Extensions.dll','/r:System.Xaml.dll',
    "/r:$framework\WPF\PresentationFramework.dll","/r:$framework\WPF\PresentationCore.dll","/r:$framework\WPF\WindowsBase.dll",
    "/r:$work\Microsoft.Web.WebView2.Core.dll","/r:$work\Microsoft.Web.WebView2.Wpf.dll",
    '/resource:.work\rules.json,Velvet.Rules')
& "$framework\csc.exe" @flags 'desktop\ProfileRules.cs' 'desktop\ProfileStore.cs' 'tests\LegacyMigration.cs'
if ($LASTEXITCODE) {throw 'Could not build the WebView migration test'}

function Invoke-ProfileFixture([string]$program,[string]$operation,[string]$name) {
    $log=Join-Path $work "$name.txt"
    $err=Join-Path $work "$name-errors.txt"
    $p=Start-Process -FilePath $program -WorkingDirectory $work -ArgumentList $operation -PassThru -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err
    # Keep a handle open so Windows PowerShell can read the exit code after a fast exit.
    $null=$p.Handle
    # The full 3D smoke test also runs on software-rendered Windows hosts.
    # Hold the original process handle and retire only our isolated fixture.
    if(!$p.WaitForExit(300000)){
        if (!$p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
        throw "Timed out running $name"
    }
    $p.WaitForExit()
    Get-Content -LiteralPath $log
    if ($p.ExitCode -ne 0) {
        Get-Content -LiteralPath $err
        $failure=Join-Path $work 'check-error.txt'
        if(Test-Path -LiteralPath $failure){Get-Content -LiteralPath $failure -Encoding UTF8}
        throw "Migration test failed on $name with exit code $($p.ExitCode)"
    }
}
Invoke-ProfileFixture $probe seed seed
Invoke-ProfileFixture $game '--check --check-small' first
Invoke-ProfileFixture $probe verify verify
Invoke-ProfileFixture $probe change change
Invoke-ProfileFixture $game '--check --check-small --check-coins' second
Invoke-ProfileFixture $probe recheck recheck
Write-Output 'Passed WebView migration and one-time import checks'
