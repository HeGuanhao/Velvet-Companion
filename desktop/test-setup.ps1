param([switch]$SkipBuild)
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$id=[Guid]::NewGuid().ToString('N')
& "$PSScriptRoot\setup.ps1" -TestId $id -SkipBuild:$SkipBuild
$base=(Resolve-Path .work).Path
$here=Join-Path $base "setup-log-$id"
$installer=Join-Path $base "SetupTest-$id.exe"
$dest=Join-Path $here '测试目录 A\绮遇 Velvet'
$reg="HKCU:\Software\VelvetCompanion.Tests.$id"
$arp="$reg\Uninstall"
$auto="$reg\Run"
$program="$dest\Velvet.exe"
$uninstaller="$dest\Uninstall.exe"
$checks=0
function Assert-VelvetSetup([bool]$Pass,[string]$Description) {
    $script:checks++
    if (!$Pass) {throw $Description}
    Write-Output "OK $Description"
}
function Invoke-SetupCheck([string]$ProgramPath,[string]$Options,[switch]$ExpectError) {
    $launch=Start-Process -FilePath $ProgramPath -ArgumentList $Options -WorkingDirectory $here -PassThru -WindowStyle Hidden
    $null=$launch.Handle
    # On Windows a replacement can finish successfully just after 90 s.
    # Report the slow step and keep the process handle for its final exit code.
    if (!$launch.WaitForExit(90000)) {
        $step = "$(Split-Path -Leaf $ProgramPath) $Options"
        Write-Warning "Still waiting for $step after 90 seconds (PID $($launch.Id))"
        if (!$launch.WaitForExit(90000)) {throw "Installer test timed out after 180 seconds: $step"}
    }
    if ($null -eq $launch.ExitCode) {throw "Missing installer exit code: $Options"}
    if($ExpectError) {
        if (!$launch.ExitCode) {throw "Unsafe installation was not rejected: $Options"}
    } elseif ($launch.ExitCode) {throw "Exit code $($launch.ExitCode) on $ProgramPath $Options"}
}
function Test-VelvetHandoff {
    # Only the redirected NSIS installer is signed, with an ephemeral key.
    # No publisher secret, real registration or user's app is used here.
    $signed=Join-Path $here "Velvet-Setup-$version-x64.exe"
    Copy-Item -LiteralPath $installer -Destination $signed
    $format='velvet-win-setup-x64-v2'
    $hash=(Get-FileHash -LiteralPath $signed -Algorithm SHA256).Hash.ToLowerInvariant()
    $size=(Get-Item -LiteralPath $signed).Length
    $utf8=[Text.UTF8Encoding]::new($false)
    $keyFile=Join-Path $here 'test-public.xml'
    $csp=[Security.Cryptography.CspParameters]::new(24)
    $csp.Flags=[Security.Cryptography.CspProviderFlags]::CreateEphemeralKey
    $rsa=[Security.Cryptography.RSACryptoServiceProvider]::new(3072,$csp)
    try {
        $rsa.PersistKeyInCsp=$false
        $payload=$utf8.GetBytes("$format`n$version`n$size`n$hash`n")
        $sig=$rsa.SignData($payload,[Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256'))
        [IO.File]::WriteAllText($keyFile,$rsa.ToXmlString($false),$utf8)
        $manifest=[ordered]@{format=$format;version=$version;bytes=$size;sha256=$hash;signature=[Convert]::ToBase64String($sig)}
        [IO.File]::WriteAllText((Join-Path $here 'velvet-setup-v2.json'),($manifest|ConvertTo-Json),$utf8)
    } finally {$rsa.Dispose()}
    $probeProgram=Join-Path $here 'TestSignedSetup.exe'
    $flags=@('/nologo','/target:exe','/platform:x64','/codepage:65001','/optimize+','/define:SETUP_FIXTURE',
        "/out:$probeProgram","/resource:$keyFile,Velvet.UpdateKeyV2",'/resource:desktop\UpdateKey.xml,Velvet.UpdateKey',
        '/r:System.dll','/r:System.Core.dll','/r:System.IO.Compression.dll','/r:System.Runtime.Serialization.dll','/r:System.Xml.dll')
    & 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe' @flags desktop\Updater.cs desktop\SignedSetup.cs tests\SetupUpdateTests.cs
    if ($LASTEXITCODE) {throw 'Handoff fixture compile failed'}
    # Neither a malformed command line nor a replay of a completed upgrade
    # may enter the ordinary installation wizard.
    Invoke-SetupCheck $installer "/S /VELVETUPDATE=0 /FROM=$version" -ExpectError
    Invoke-SetupCheck $installer "/S /VELVETUPDATE=2147483647 /FROM=$version" -ExpectError
    $marker=Join-Path $dest 'Velvet.install'
    $priorMarker=[IO.File]::ReadAllText($marker)
    $from='0.3.3'
    Assert-VelvetSetup ($priorMarker.Contains("Version=$version")) 'installer has a readable version marker'
    foreach($reopen in 0,1) {
        Set-ItemProperty -LiteralPath $arp -Name DisplayVersion -Value $from
        Invoke-SetupCheck $installer "/S /VELVETUPDATE=2147483647 /FROM=$from" -ExpectError
        [IO.File]::WriteAllText($marker,$priorMarker.Replace("Version=$version","Version=$from"),[Text.Encoding]::ASCII)
        Set-Content -LiteralPath "$dest\README.txt" -Encoding ASCII -Value 'prior release payload'
        & $probeProgram $here $dest $from $reopen
        if($LASTEXITCODE) {throw 'Handoff fixture failed'}
        Test-VelvetPayload
        $registration=Get-ItemProperty -LiteralPath $arp
        Assert-VelvetSetup ($registration.DisplayVersion -eq $version -and $registration.InstallLocation -eq $dest) 'in-place signed upgrade registration'
        Assert-VelvetSetup ($registration.AutoRun -eq 1 -and $registration.Desktop -eq 0 -and !(Test-Path -LiteralPath "$dest\Desktop.lnk")) 'signed upgrade preserves installation settings'
    }
}
function Test-VelvetPayload {
    foreach($file in Get-ChildItem 'release\Velvet' -File -Recurse) {
        $relative=$file.FullName.Substring((Resolve-Path 'release\Velvet').Path.Length+1)
        $installed=Join-Path $dest $relative
        if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $installed).Hash) {
            throw "Unexpected bytes: $relative"
        }
    }
    Write-Output 'OK game bytes match the build'
}
function Uninstall-VelvetFixture {
    $info=Get-ItemProperty -LiteralPath $arp
    Assert-VelvetSetup ($info.UninstallString -ceq ('"'+$uninstaller+'"')) 'quoted uninstall path'
    Assert-VelvetSetup ($info.QuietUninstallString -ceq ('"'+$uninstaller+'" /S')) 'silent uninstall command'
    Invoke-SetupCheck $uninstaller '/S'
    # NSIS runs the uninstaller from a temporary copy so that it can remove itself.
    $limit=[DateTime]::UtcNow.AddSeconds(28)
    while (((Test-Path -LiteralPath $arp) -or (Test-Path -LiteralPath $uninstaller)) -and [DateTime]::UtcNow -lt $limit) {
        Start-Sleep -Milliseconds 130
    }
    Assert-VelvetSetup (!(Test-Path -LiteralPath $reg)) 'test records and startup registration removed'
    Assert-VelvetSetup (!(Test-Path -LiteralPath $program) -and !(Test-Path -LiteralPath $uninstaller)) 'game and uninstaller removed'
    Assert-VelvetSetup (!(Test-Path -LiteralPath "$dest\Desktop.lnk")) 'desktop link removed'
}
# The test build redirects registration, autorun and both shortcuts. Never
# install into the real game folder or use its saved data during a test.
New-Item -ItemType Directory -Path $here | Out-Null
try {
    $old="$here\旧的解压版"
    New-Item -ItemType Directory -Path $old | Out-Null
    Set-Content -LiteralPath "$old\README.txt" -Value 'preserve' -Encoding UTF8
    Invoke-SetupCheck $installer "/S /D=$old" -ExpectError
    Assert-VelvetSetup ((Get-Content -LiteralPath "$old\README.txt" -Encoding UTF8) -eq 'preserve') 'unmanaged folder not overwritten'
    Invoke-SetupCheck $installer "/S /D=$dest"
    Test-VelvetPayload
    $info=Get-ItemProperty -LiteralPath $arp
    $version=(Get-Content -LiteralPath package.json -Raw -Encoding UTF8 | ConvertFrom-Json).version
    Assert-VelvetSetup ($info.DisplayVersion -ceq $version -and $info.DisplayName -eq '绮遇 Velvet') 'Windows Apps version and name'
    Assert-VelvetSetup ($info.InstallLocation -eq $dest) 'custom path with spaces and Chinese characters'
    Assert-VelvetSetup ($info.AutoRun -eq 0 -and !(Test-Path -LiteralPath $auto)) 'no automatic launch by default'
    Add-Type -Path 'tests\SetupShortcut.cs'
    Assert-VelvetSetup ((Test-Path -LiteralPath "$dest\Desktop.lnk") -and !(Test-Path -LiteralPath "$dest\Start.lnk")) 'only the desktop shortcut is created by default'
    Assert-VelvetSetup ($null -eq $info.StartMenu) 'fresh install has no Start menu option'
    $shortcut=[SetupShortcut]::new("$dest\Desktop.lnk")
    Assert-VelvetSetup ($shortcut.TargetPath -ieq $program -and $shortcut.WorkingDirectory -ieq $dest) 'desktop target and working directory'
    # Reinstall after an old or hand-created desktop link has survived.
    $shortcut.TargetPath="$here\old\Velvet.exe"
    $shortcut.Arguments='--stale'
    $shortcut.WorkingDirectory=$here
    $shortcut.Save()
    Invoke-SetupCheck $installer '/S'
    $shortcut=[SetupShortcut]::new("$dest\Desktop.lnk")
    Assert-VelvetSetup ($shortcut.TargetPath -ieq $program -and !$shortcut.Arguments -and $shortcut.WorkingDirectory -ieq $dest) 'stale desktop shortcut retargeted without user intervention'
    Assert-VelvetSetup (!(Test-Path -LiteralPath $auto)) 'reinstall does not enable logon'
    $kept=Join-Path $here 'known-link.lnk'
    Copy-Item -LiteralPath "$dest\Desktop.lnk" -Destination $kept
    [IO.File]::WriteAllText("$dest\Desktop.lnk",'personal data')
    Invoke-SetupCheck $installer '/S' -ExpectError
    Assert-VelvetSetup ([IO.File]::ReadAllText("$dest\Desktop.lnk") -ceq 'personal data') 'not a shortcut, left unchanged'
    Copy-Item -LiteralPath $kept -Destination "$dest\Desktop.lnk" -Force
    # Recreate the managed link written by 0.3.1. Failed upgrades and
    # failed uninstalls must leave it in place until the files are safe.
    Copy-Item -LiteralPath "$dest\Desktop.lnk" -Destination "$dest\Start.lnk"
    New-ItemProperty -LiteralPath $arp -Name StartMenu -Value 1 -PropertyType DWord | Out-Null
    # A separate executable plus _?= waits for the real uninstall section
    # rather than the stub that normally relaunches itself under TEMP.
    $probe=Join-Path $here 'RemoveTest.exe'
    Copy-Item -LiteralPath $uninstaller -Destination $probe
    $bundle=Join-Path $dest 'assets\Velvet.html'
    $lock=[IO.File]::Open($bundle,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None)
    try {Invoke-SetupCheck $probe "/S _?=$dest" -ExpectError}
    finally {$lock.Dispose()}
    Test-VelvetPayload
    Assert-VelvetSetup ((Test-Path -LiteralPath $uninstaller) -and (Test-Path -LiteralPath $arp)) 'locked uninstall leaves the app registered'
    Assert-VelvetSetup ((Test-Path -LiteralPath "$dest\Desktop.lnk") -and (Test-Path -LiteralPath "$dest\Start.lnk")) 'locked uninstall keeps existing shortcuts'
    $flags=[IO.File]::GetAttributes($bundle)
    try {
        [IO.File]::SetAttributes($bundle,($flags -bor [IO.FileAttributes]::ReadOnly))
        Invoke-SetupCheck $probe "/S _?=$dest" -ExpectError
    } finally {[IO.File]::SetAttributes($bundle,$flags)}
    Test-VelvetPayload
    Assert-VelvetSetup ((Test-Path -LiteralPath $arp) -and (Test-Path -LiteralPath $uninstaller)) 'rollback if an installed file is read-only'
    Set-Content -LiteralPath "$dest\私人笔记.txt" -Value 'keep' -Encoding UTF8
    Set-Content -LiteralPath "$dest\assets\my-file.dat" -Value 'keep' -Encoding UTF8
    Set-Content -LiteralPath "$dest\README.txt" -Value 'old build' -Encoding UTF8
    $lock=[IO.File]::Open("$dest\assets\Velvet.html",[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None)
    try{Invoke-SetupCheck $installer "/S /D=$dest" -ExpectError}
    finally{$lock.Dispose()}
    Assert-VelvetSetup ((Get-Content -LiteralPath "$dest\README.txt" -Encoding UTF8) -eq 'old build' -and (Test-Path -LiteralPath $program)) 'rollback after locked file'
    Assert-VelvetSetup (Test-Path -LiteralPath "$dest\Start.lnk") 'failed upgrade preserved legacy shortcut'
    Invoke-SetupCheck $installer "/S /DESKTOP=0 /AUTORUN=1 /D=$dest"
    Test-VelvetPayload
    Assert-VelvetSetup (!(Test-Path -LiteralPath "$dest\Desktop.lnk") -and !(Test-Path -LiteralPath "$dest\Start.lnk")) 'desktop opt-out and legacy link removal'
    Assert-VelvetSetup ($null -eq (Get-ItemProperty -LiteralPath $arp).StartMenu) 'legacy shortcut preference retired'
    Assert-VelvetSetup ((Get-ItemPropertyValue -LiteralPath $auto -Name VelvetCompanion) -ceq ('"'+$program+'"')) 'optional startup is quoted'
    Invoke-SetupCheck $installer '/S'
    Assert-VelvetSetup ((Get-ItemPropertyValue -LiteralPath $arp -Name InstallLocation) -eq $dest -and (Get-ItemPropertyValue -LiteralPath $arp -Name AutoRun) -eq 1) 'upgrade remembers previous options'
    Assert-VelvetSetup (!(Test-Path -LiteralPath "$dest\Desktop.lnk") -and !(Test-Path -LiteralPath "$dest\Start.lnk")) 'upgrade respects desktop opt-out'
    Test-VelvetHandoff
    $manual=[SetupShortcut]::new("$dest\Desktop.lnk")
    $manual.TargetPath="$here\previous\Velvet.exe"
    $manual.Save()
    Invoke-SetupCheck $installer '/S'
    Assert-VelvetSetup ([SetupShortcut]::new("$dest\Desktop.lnk").TargetPath -ieq $program -and (Get-ItemPropertyValue -LiteralPath $arp -Name Desktop) -eq 1) 'user restored a desktop link after opting out'
    Invoke-SetupCheck $installer '/S /DESKTOP=0'
    Assert-VelvetSetup (!(Test-Path -LiteralPath "$dest\Desktop.lnk")) 'explicit opt-out still wins'
    # A user may have replaced the link with another shortcut since install.
    $custom=[SetupShortcut]::new("$dest\Start.lnk")
    $custom.TargetPath="$dest\私人笔记.txt"
    $custom.Save()
    New-ItemProperty -LiteralPath $arp -Name StartMenu -Value 1 -PropertyType DWord | Out-Null
    $prior=(Get-FileHash -LiteralPath "$dest\Start.lnk").Hash
    Invoke-SetupCheck $installer '/S'
    Assert-VelvetSetup ((Get-FileHash -LiteralPath "$dest\Start.lnk").Hash -eq $prior) 'replaced shortcut preserved on upgrade'
    Uninstall-VelvetFixture
    Assert-VelvetSetup ((Get-FileHash -LiteralPath "$dest\Start.lnk").Hash -eq $prior) 'replaced shortcut preserved on uninstall'
    Assert-VelvetSetup ((Get-Content -LiteralPath "$dest\私人笔记.txt" -Encoding UTF8) -eq 'keep' -and (Get-Content -LiteralPath "$dest\assets\my-file.dat" -Encoding UTF8) -eq 'keep') 'unmanaged files preserved on uninstall'
    $dest=Join-Path $here '重装 B'
    $program="$dest\Velvet.exe"
    $uninstaller="$dest\Uninstall.exe"
    Invoke-SetupCheck $installer "/S /DESKTOP=0 /STARTMENU=1 /D=$dest"
    Test-VelvetPayload
    Assert-VelvetSetup (!(Test-Path -LiteralPath "$dest\Desktop.lnk") -and !(Test-Path -LiteralPath "$dest\Start.lnk")) 'retired STARTMENU switch cannot create a link'
    Uninstall-VelvetFixture
    Assert-VelvetSetup (!(Test-Path -LiteralPath $dest)) 'clean install leaves no program files'
    Write-Output "Verified $checks setup assertions"
} finally {
    if (Test-Path -LiteralPath $arp) {Write-Warning "Test installation available for diagnostics: $here"}
}
