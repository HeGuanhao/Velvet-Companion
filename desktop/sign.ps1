param([switch]$Initialize, [switch]$TestBuild)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
Set-Location (Split-Path -Parent $PSScriptRoot)
$public = Join-Path $PSScriptRoot 'UpdateKey.xml'
$vault = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'VelvetPublisher'
$secret = Join-Path $vault 'windows-v1.dpapi'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$entropy = $utf8.GetBytes("Velvet Windows publishing v1")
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
            [IO.File]::WriteAllBytes($secret,$protected)
        } finally {
            [Array]::Clear($privateBytes,0,$privateBytes.Length)
        }
        [IO.File]::WriteAllText($public,$rsa.ToXmlString($false),$utf8)
        Write-Output 'Created a Windows user-protected signing identity. Only UpdateKey.xml is public.'
        exit 0
    }
    if (!(Test-Path -LiteralPath $secret)) {throw 'No local release signing identity.'}
    $raw = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($secret),$entropy,$scope)
    try { $rsa.ImportCspBlob($raw) } finally { [Array]::Clear($raw,0,$raw.Length) }
    if ($rsa.ToXmlString($false) -cne [IO.File]::ReadAllText($public).Trim()) {
        throw 'The publishing key does not match this project.'
    }
    $root = (Get-Location).Path
    $out = if ($TestBuild) {Join-Path $root '.work/signed'} else {Join-Path $root 'release'}
    $src = if ($TestBuild) {Join-Path $root '.work/native-check'} else {Join-Path $out 'Velvet'}
    [IO.Directory]::CreateDirectory($out) | Out-Null
    $version = (Get-Content -LiteralPath package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
    $exe = Join-Path $src 'Velvet.exe'
    if ([Reflection.AssemblyName]::GetAssemblyName($exe).Version.ToString(3) -cne $version) {throw 'Version mismatch'}
    $zipPath = Join-Path $out 'Velvet-Windows-x64.zip'
    $output = [IO.File]::Open($zipPath,[IO.FileMode]::Create,[IO.FileAccess]::Write,[IO.FileShare]::None)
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
    $hash=(Get-FileHash -Algorithm SHA256 -LiteralPath $zipPath).Hash.ToLowerInvariant()
    $size=(Get-Item -LiteralPath $zipPath).Length
    $format='velvet-win-x64-v1'
    $payload=$utf8.GetBytes("$format`n$version`n$size`n$hash`n")
    $algorithm = [Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256')
    $signature=[Convert]::ToBase64String($rsa.SignData($payload,$algorithm))
    $json=[ordered]@{format=$format;version=$version;bytes=$size;sha256=$hash;signature=$signature} | ConvertTo-Json
    [IO.File]::WriteAllText((Join-Path $out 'velvet-update.json'),$json,$utf8)
    Write-Output "Velvet $version Windows x64 - $size bytes - SHA256 $hash"
} finally {
    $rsa.Dispose()
}
