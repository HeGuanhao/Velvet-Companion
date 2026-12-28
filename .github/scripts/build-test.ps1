$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
$version = (Get-Content -LiteralPath package.json -Encoding UTF8 -Raw | ConvertFrom-Json).version
$lock = Get-Content -LiteralPath package-lock.json -Encoding UTF8 -Raw | ConvertFrom-Json -AsHashtable
if ($version -cnotmatch '^\d+\.\d+\.\d+$' -or $version -cne $lock.version -or $version -cne $lock.packages[''].version) {
    throw 'Package version mismatch'
}
# Keep installation checks separate from the offline 3D fitting stress test.
npm.cmd ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE) { throw 'Dependency installation failed' }
node --test tests/game.test.js tests/wardrobe.test.js
if ($LASTEXITCODE) { throw 'Game or wardrobe regression' }
npm.cmd run build
if ($LASTEXITCODE) { throw 'Web build failed' }

# The real NSIS installer and migration probe both require Evergreen WebView2.
# Only a disposable, GitHub-hosted build machine may provision the runtime.
function Test-EdgeRuntime {
    $suffix = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'
    foreach ($key in @("HKLM:\SOFTWARE\WOW6432Node\$suffix","HKCU:\SOFTWARE\$suffix")) {
        $pv = Get-ItemPropertyValue -LiteralPath $key -Name pv -ErrorAction SilentlyContinue
        if ($pv -and $pv -ne '0.0.0.0') { return $true }
    }
    return $false
}
if (!(Test-EdgeRuntime)) {
    if ($env:GITHUB_ACTIONS -cne 'true' -or $env:RUNNER_ENVIRONMENT -cne 'github-hosted') { throw 'WebView2 is required' }
    $bootstrap = Join-Path $env:RUNNER_TEMP 'MicrosoftEdgeWebview2Setup.exe'
    Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $bootstrap -MaximumRetryCount 2
    $auth = Get-AuthenticodeSignature -LiteralPath $bootstrap
    if ($auth.Status -ne 'Valid' -or $auth.SignerCertificate.GetNameInfo('SimpleName',$false) -cne 'Microsoft Corporation') {
        throw 'Unexpected WebView2 bootstrapper signature'
    }
    $process = Start-Process -FilePath $bootstrap -ArgumentList '/silent','/install' -WindowStyle Hidden -Wait -PassThru
    if ($process.ExitCode -ne 0 -or !(Test-EdgeRuntime)) { throw 'Missing WebView2 runtime after installation' }
}

function Invoke-DesktopTest([string]$Name, [string[]]$Options = @()) {
    & powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "./desktop/$Name.ps1" @Options
    if ($LASTEXITCODE) { throw "$Name failed." }
}
Invoke-DesktopTest 'test-profile'
Invoke-DesktopTest 'setup'
Invoke-DesktopTest 'test-setup' @('-SkipBuild')
# GitHub's Windows runners do not have a dedicated graphics card.
# Use Windows software rendering for the isolated WebView2 test only.
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--use-angle=d3d11-warp --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows'
try { Invoke-DesktopTest 'test-migration' }
finally { Remove-Item Env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS -ErrorAction SilentlyContinue }
if ((Get-Item -LiteralPath "release/Velvet-Setup-$version-x64.exe").VersionInfo.ProductVersion -cne $version) {
    throw 'Unexpected installer version'
}
