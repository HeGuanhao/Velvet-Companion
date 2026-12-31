# Measure the installed game for reporting. The 500 MB product budget applies
# only to the final setup executable, not the installed directory.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$GameFolder,
    [string]$Installer,
    [string]$Archive,
    [switch]$UpdatePackage
)
$ErrorActionPreference = 'Stop'
# The installer and its update feed use decimal MB. Legacy ZIPs use MiB.
$limitBytes = 500000000L
$updateLimit = 96L * 1024 * 1024
if (!(Test-Path -LiteralPath $GameFolder -PathType Container)) {throw 'Missing game folder'}
$gameFiles = @(Get-ChildItem -LiteralPath $GameFolder -File -Force -Recurse)
if (!$gameFiles.Count) {throw 'Empty game folder'}
[long]$total = 0
[long]$largest = 0
foreach ($file in $gameFiles) {
    $total += $file.Length
    if ($largest -lt $file.Length) {$largest=$file.Length}
}
if ($Installer) {
    $setup=Get-Item -LiteralPath $Installer -ErrorAction Stop
    if ($setup.PSIsContainer -or $setup.Length -le 0 -or $setup.Length -ge $limitBytes) {
        throw 'Installer must be a nonempty file smaller than 500 MB'
    }
    Write-Output ("Windows setup: {0:N2} MB ({1} bytes) | limit < 500 MB" -f ($setup.Length/1000000.0),$setup.Length)
}
[long]$zipBytes = 0
if ($Archive) {
    $zipFile=Get-Item -LiteralPath $Archive -ErrorAction Stop
    $zipBytes=$zipFile.Length
    if ($zipBytes -le 0) {throw "ZIP must not be empty"}
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip=[IO.Compression.ZipFile]::OpenRead($zipFile.FullName)
    try {
        [long]$unpacked=0
        foreach ($entry in $zip.Entries) {
            $unpacked+=$entry.Length
            if ($UpdatePackage -and $entry.Length -gt $updateLimit) {throw 'An entry exceeds the updater limit of 96 MiB'}
        }
        if ($UpdatePackage -and ($unpacked -gt 2*$updateLimit -or $zipBytes -gt $updateLimit)) {
            throw 'The update would exceed Updater.cs limits (96 MiB ZIP or 192 MiB extracted)'
        }
    } finally { $zip.Dispose() }
} elseif ($UpdatePackage) {
    throw 'UpdatePackage requires Archive'
}
if ($largest -gt $updateLimit -or $total -gt 2*$updateLimit) {
    Write-Warning 'This directory exceeds a legacy ZIP update threshold. Signed setup updates use the installer size instead.'
}
Write-Output ("Windows game: {0:N2} MB ({1} bytes)" -f ($total/1000000.0),$total)
if ($Archive) {Write-Output ("ZIP: {0:N2} MB ({1} bytes) | extracted: {2} bytes" -f ($zipBytes/1000000.0),$zipBytes,$unpacked)}
