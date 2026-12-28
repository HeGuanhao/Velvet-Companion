$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '../..'))
$version = (Get-Content -LiteralPath package.json -Encoding UTF8 -Raw | ConvertFrom-Json).version
if ($version -cnotmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version' }
$name = "Velvet-Setup-$version-x64.exe"
$header = 'velvet-setup-v2.json'
$manifest = Get-Content -LiteralPath "release/$header" -Raw -Encoding UTF8 | ConvertFrom-Json
$setup = Get-Item -LiteralPath "release/$name"
if ($manifest.version -cne $version -or $manifest.format -cne 'velvet-win-setup-x64-v2' -or
    $setup.VersionInfo.ProductVersion -cne $version -or $setup.Length -ne $manifest.bytes) {
    throw 'Signed installer metadata mismatch'
}
$expected = @(foreach ($file in @($name,$header)) {
    $hash = (Get-FileHash -LiteralPath "release/$file" -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $file"
})
$actual = @(Get-Content -LiteralPath 'release/SHA256SUMS.txt' -Encoding ASCII)
if ($actual.Count -ne 2 -or ($actual -join '|') -cne ($expected -join '|')) { throw 'Checksum list mismatch' }
# Uses the embedded public key. This command never starts a downloaded installer.
& ./desktop/test-updates.ps1 -SignedSetup
if ($LASTEXITCODE) { throw 'Installer signature or update test failed' }
