param([switch]$SoftwareRendering)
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
& "$framework\csc.exe" @flags 'desktop\ProfileRules.cs' 'desktop\ProfileStore.cs' 'desktop\WebViewCheck.cs' 'tests\LegacyMigration.cs'
if ($LASTEXITCODE) {throw 'Could not build the WebView migration test'}

function Invoke-ProfileFixture([string]$program,[string]$operation,[string]$name) {
    $log=Join-Path $work "$name.txt"
    $err=Join-Path $work "$name-errors.txt"
    $trace=Join-Path $work 'check.log'
    $web=$name -in 'seed','first','change','second'
    if($web -and $SoftwareRendering){$operation+=' --check-warp'}
    # Each launch owns its trace. Never mistake the seed or first run for
    # evidence that the next WebView process started.
    if($web){[IO.File]::WriteAllText($trace,'')}
    Write-Output "Migration stage $name"
    $clock=[Diagnostics.Stopwatch]::StartNew()
    $p=Start-Process -FilePath $program -WorkingDirectory $work -ArgumentList $operation -PassThru -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $err
    try {
        # Hold the original handle and keep the 300s deadline per process.
        $null=$p.Handle
        do {
            $left=[Math]::Max(0L,300000L-$clock.ElapsedMilliseconds)
            if($p.WaitForExit([Math]::Min(15000,[int]$left))){break}
            if($web){
                $last=Get-Content -LiteralPath $trace -Encoding UTF8 -Tail 1 -ErrorAction SilentlyContinue
                Write-Output "[$name $($clock.ElapsedMilliseconds)ms] $last"
            }
            if($clock.ElapsedMilliseconds -ge 300000){
                if (!$p.HasExited) { $p.Kill(); [void]$p.WaitForExit(10000) }
                throw "Timed out running $name"
            }
        } while($true)
        $p.WaitForExit()
        Get-Content -LiteralPath $log
        if ($p.ExitCode -ne 0) {
            Get-Content -LiteralPath $err
            $failure=Join-Path $work 'check-error.txt'
            if(Test-Path -LiteralPath $failure){Get-Content -LiteralPath $failure -Encoding UTF8}
            throw "Migration test failed on $name with exit code $($p.ExitCode)"
        }
        if($web -and !(Select-String -LiteralPath $trace -Quiet -Pattern 'ms done release profile ')){
            throw "Missing WebView profile release on $name"
        }
        if($name -in 'first','second'){
            $lines=Get-Content -LiteralPath $trace -Encoding UTF8
            if(!($lines -match ' OK desktop checks$') -or ($lines -match 'ms verified ').Count -ne 10){
                throw "Incomplete desktop checks on $name"
            }
            if($name -eq 'first'){
                $frames=New-Item -Path (Join-Path $work 'first-frames') -ItemType Directory
                Get-ChildItem -LiteralPath $work -File -Filter 'check-*.png' | Copy-Item -Destination $frames.FullName
            }
        }
    } finally {
        $p.Dispose()
        if($web){
            Copy-Item -LiteralPath $trace -Destination (Join-Path $work "$name-check.log")
            Get-Content -LiteralPath $trace -Encoding UTF8 |
                Where-Object {$_ -match 'ms renderer |buffer |displayed and saved|done capture|WebView2 |process failed'} |
                ForEach-Object {Write-Output "[$name] $_"}
            Get-Content -LiteralPath $trace -Encoding UTF8 -Tail 3 |
                ForEach-Object {Write-Output "[$name last] $_"}
        }
        Write-Output "Migration stage $name finished in $($clock.ElapsedMilliseconds)ms"
    }
}
Invoke-ProfileFixture $probe seed seed
Invoke-ProfileFixture $game '--check --check-small' first
Invoke-ProfileFixture $probe verify verify
Invoke-ProfileFixture $probe change change
Invoke-ProfileFixture $game '--check --check-small --check-coins' second
Invoke-ProfileFixture $probe recheck recheck
Write-Output 'Passed WebView migration and one-time import checks'
