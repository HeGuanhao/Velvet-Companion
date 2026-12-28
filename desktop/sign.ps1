param([switch]$Initialize, [switch]$TestBuild, [switch]$Installer, [switch]$Hosted)
if ($Hosted -and (!$Installer -or $Initialize -or $TestBuild -or
    $env:GITHUB_ACTIONS -ne 'true' -or $env:GITHUB_REF -cne 'refs/heads/main' -or
    $env:GITHUB_REPOSITORY_ID -cne '1512172503' -or $env:GITHUB_REF_PROTECTED -ne 'true' -or
    $env:GITHUB_ACTOR_ID -cne '119019103' -or $env:GITHUB_TRIGGERING_ACTOR -cne 'HeGuanhao' -or
    $env:GITHUB_EVENT_NAME -cne 'workflow_dispatch' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted')) {
    throw 'Only the protected installer release workflow may use the hosted signer.'
}
if ($Installer -and $TestBuild) {throw 'A test installer must never be signed for release.'}
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
Set-Location (Split-Path -Parent $PSScriptRoot)
$generation = if ($Installer) {'v2'} else {'v1'}
$public = Join-Path $PSScriptRoot $(if ($Installer) {'UpdateKeyV2.xml'} else {'UpdateKey.xml'})
$vault = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'VelvetPublisher'
$secret = Join-Path $vault "windows-$generation.dpapi"
$utf8 = New-Object System.Text.UTF8Encoding($false)
$entropy = $utf8.GetBytes("Velvet Windows publishing $generation")
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
$provider = New-Object System.Security.Cryptography.CspParameters
$provider.ProviderType = 24
$rsa = New-Object Security.Cryptography.RSACryptoServiceProvider(3072, $provider)
$rsa.PersistKeyInCsp = $false
try {
    if ($Initialize) {
        if ((Test-Path -LiteralPath $public) -or (Test-Path -LiteralPath $secret)) {
            throw 'Refusing to replace an existing signing identity.'
        }
        [IO.Directory]::CreateDirectory($vault) | Out-Null
        $privateBytes = $rsa.ExportCspBlob($true)
        try {
            $protected = [Security.Cryptography.ProtectedData]::Protect($privateBytes,$entropy,$scope)
            $stream = [IO.File]::Open($secret,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
            try { $stream.Write($protected,0,$protected.Length) } finally { $stream.Dispose() }
        } finally {
            [Array]::Clear($privateBytes,0,$privateBytes.Length)
        }
        $stream = [IO.File]::Open($public,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
        try {
            $bytes = $utf8.GetBytes($rsa.ToXmlString($false))
            $stream.Write($bytes,0,$bytes.Length)
        } finally { $stream.Dispose() }
        Write-Output "Created Windows user-protected identity $generation. Only the public key belongs in source control."
        exit 0
    }
    if ($Hosted) {
        if (!$env:VELVET_INSTALLER_CSP_B64) {throw 'Missing installer release identity.'}
        try { $raw = [Convert]::FromBase64String($env:VELVET_INSTALLER_CSP_B64) }
        finally { $env:VELVET_INSTALLER_CSP_B64 = $null }
    } else {
        if (!(Test-Path -LiteralPath $secret)) {throw 'No local release signing identity.'}
        $raw = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$entropy,$scope)
    }
    try { $rsa.ImportCspBlob($raw) } finally { [Array]::Clear($raw,0,$raw.Length) }
    if ($rsa.PublicOnly -or $rsa.KeySize -ne 3072 -or $rsa.ToXmlString($false) -cne [IO.File]::ReadAllText($public).Trim()) {
        throw 'The publishing key does not match this project.'
    }
    $root = (Get-Location).Path
    $out = if ($TestBuild) {Join-Path $root '.work/signed'} else {Join-Path $root 'release'}
    $src = if ($TestBuild) {Join-Path $root '.work/native-check'} else {Join-Path $out 'Velvet'}
    [IO.Directory]::CreateDirectory($out) | Out-Null
    $version = (Get-Content -LiteralPath package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
    $exe = Join-Path $src 'Velvet.exe'
    if ([Reflection.AssemblyName]::GetAssemblyName($exe).Version.ToString(3) -cne $version) {throw 'Version mismatch'}
    if ($Installer) {
        $artifact=Join-Path $out "Velvet-Setup-$version-x64.exe"
        $setup=Get-Item -LiteralPath $artifact
        if ($setup.VersionInfo.ProductVersion -cne $version -or $setup.Length -le 0 -or $setup.Length -ge 500000000) {
            throw 'Installer version or size mismatch.'
        }
        $format='velvet-win-setup-x64-v2'
        $manifest='velvet-setup-v2.json'
    } else {
        $artifact = Join-Path $out 'Velvet-Windows-x64.zip'
        $output = [IO.File]::Open($artifact,[IO.FileMode]::Create,[IO.FileAccess]::Write,[IO.FileShare]::None)
        try {
            $zip = New-Object IO.Compression.ZipArchive($output,[IO.Compression.ZipArchiveMode]::Create)
            try {
                $files = @('Velvet.exe','assets/Velvet.html','README.txt','THIRD-PARTY.txt',
                    'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.Wpf.dll','WebView2Loader.dll',
                    'WebView2-LICENSE.txt','WebView2-NOTICE.txt')
                foreach ($file in $files) {
                    $entry=$zip.CreateEntry("Velvet/$file",[IO.Compression.CompressionLevel]::Optimal)
                    $entry.LastWriteTime=[DateTimeOffset]::Parse("2026-01-01T00:00:00Z")
                    $inputStream=[IO.File]::OpenRead((Join-Path $src $file))
                    try {
                        $z = $entry.Open()
                        try { $inputStream.CopyTo($z) } finally { $z.Dispose() }
                    } finally { $inputStream.Dispose() }
                }
            } finally { $zip.Dispose() }
        } finally { $output.Dispose() }
        $format='velvet-win-x64-v1'
        $manifest='velvet-update.json'
    }
    $hash=(Get-FileHash -Algorithm SHA256 -LiteralPath $artifact).Hash.ToLowerInvariant()
    $size=(Get-Item -LiteralPath $artifact).Length
    $payload=$utf8.GetBytes("$format`n$version`n$size`n$hash`n")
    $algorithm = [Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256')
    $signature=[Convert]::ToBase64String($rsa.SignData($payload,$algorithm))
    $json=[ordered]@{format=$format;version=$version;bytes=$size;sha256=$hash;signature=$signature} | ConvertTo-Json
    [IO.File]::WriteAllText((Join-Path $out $manifest),$json,$utf8)
    if ($Hosted) {
        $manifestHash = (Get-FileHash -LiteralPath (Join-Path $out $manifest) -Algorithm SHA256).Hash.ToLowerInvariant()
        @("$hash  $($setup.Name)", "$manifestHash  $manifest") | Set-Content -LiteralPath (Join-Path $out 'SHA256SUMS.txt') -Encoding ASCII
    }
    Write-Output "Velvet $version Windows x64 - $size bytes - SHA256 $hash"
} finally {
    $rsa.Dispose()
}
