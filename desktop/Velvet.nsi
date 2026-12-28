; Only the Windows application belongs to the installer. WebView, settings
; and saves stay in the user's existing LocalAppData profile on uninstall.
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 32
CRCCheck force
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!include "FileFunc.nsh"
!include "WordFunc.nsh"
!include "nsDialogs.nsh"
!include "LogicLib.nsh"
!include "Win\COM.nsh"
!define APP "绮遇 Velvet"
!define EXE "Velvet.exe"
!define BASE "..\release\Velvet"
!define SITE "https://github.com/HeGuanhao/Velvet-Companion"
!define EDGE "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
!define SIGN "VelvetCompanion.Windows.v1"
!ifdef TESTID
  !define ARP "Software\VelvetCompanion.Tests.${TESTID}\Uninstall"
  !define RUN "Software\VelvetCompanion.Tests.${TESTID}\Run"
  !define GUARD "Local\Velvet-Test-${TESTID}"
  OutFile "..\.work\SetupTest-${TESTID}.exe"
  InstallDir "$TEMP\Velvet-Test-${TESTID}"
!else
  !define ARP "Software\Microsoft\Windows\CurrentVersion\Uninstall\VelvetCompanion"
  !define RUN "Software\Microsoft\Windows\CurrentVersion\Run"
  !define GUARD "Local\Velvet-Studio-v1"
  OutFile "..\release\Velvet-Setup-${VERSION}-x64.exe"
  InstallDir "$LOCALAPPDATA\Programs\Velvet Companion"
!endif
Name "${APP}"
Caption "${APP} 安装向导"
UninstallCaption "卸载 ${APP}"
BrandingText "Velvet   /   ${VERSION}     "
InstallDirRegKey HKCU "${ARP}" "InstallLocation"
ShowInstDetails nevershow
ShowUninstDetails nevershow
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "CompanyName" "HeGuanhao"
VIAddVersionKey "FileVersion" "${VERSION}.0"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileDescription" "${APP} 安装程序"
VIAddVersionKey "LegalCopyright" "HeGuanhao"

!define MUI_ICON "velvet.ico"
!define MUI_UNICON "velvet.ico"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "..\.work\header.bmp"
!define MUI_HEADERIMAGE_UNBITMAP "..\.work\header.bmp"
!define MUI_WELCOMEFINISHPAGE_BITMAP "..\.work\finish.bmp"
!define MUI_TEXTCOLOR "48232F"
!ifndef TESTID
  !define MUI_ABORTWARNING
!endif
!define MUI_FINISHPAGE_TITLE "绮遇已安装"
!define MUI_FINISHPAGE_TEXT "左键拖动角色，用滚轮调节大小。$\r$\n按住右键左右拖动可转身。$\r$\n轻按右键，选「打开试衣间」继续搭配。"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Velvet.exe"
!define MUI_FINISHPAGE_RUN_TEXT "打开绮遇"
!ifdef TESTID
  ; A test wizard must never launch with the player's real profile.
  !define MUI_FINISHPAGE_RUN_PARAMETERS "--check"
!endif
!define MUI_FINISHPAGE_NOREBOOTSUPPORT
!define MUI_UNCONFIRMPAGE_TEXT_TOP "卸载将移除游戏程序、快捷方式和开机启动项。你的角色、金币、进度和设置会保留在本机，重装后可以继续使用。"
!define MUI_UNCONFIRMPAGE_TEXT_LOCATION "将卸载此文件夹中的绮遇程序"
Page custom Choices LeaveChoices
!insertmacro MUI_PAGE_INSTFILES
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishLabels
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
SetFont /LANG=2052 "Microsoft YaHei UI" 9

Var destEdit
Var desktopBox
Var loginBox
Var desktopFlag
Var loginFlag
Var desktopPath
Var legacyMenuPath
Var oldDir
Var staged
Var backup
Var problem
Var appLock
Var upgradeFrom
Var reopen
Var linkState
; Inspect without resolving the old target or following a filesystem link.
; -1 unsafe, 0 absent, 1 normal shortcut, 2 previous Velvet, 3 owned by this installation.
!macro InspectDesktop
  StrCpy $linkState -1
  System::Call 'kernel32::GetFileAttributesW(w "$desktopPath") i .r3 ?e'
  Pop $4
  ${If} $3 = -1
    ${If} $4 = 2
    ${OrIf} $4 = 3
      StrCpy $linkState 0
    ${EndIf}
  ${Else}
    IntOp $3 $3 & 0x411
    ${If} $3 = 0
      !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
      ${If} $0 P<> 0
        ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
        ${If} $1 P<> 0
          ${IPersistFile::Load} $1 '("$desktopPath",0).r2'
          ${IUnknown::Release} $1 ""
          ${If} $2 = 0
            StrCpy $linkState 1
            ${IShellLink::GetPath} $0 '(.r3,${NSIS_MAX_STRLEN},0,4).r2'
            ${If} $2 = 0
              ${GetFileName} "$3" $4
              ${If} $4 == "${EXE}"
                StrCpy $linkState 2
                ${If} $3 == "$INSTDIR\${EXE}"
                  ${IShellLink::GetArguments} $0 '(.r3,${NSIS_MAX_STRLEN}).r2'
                  ${If} $2 = 0
                  ${AndIf} $3 == ""
                    StrCpy $linkState 3
                  ${EndIf}
                ${EndIf}
              ${EndIf}
            ${EndIf}
          ${EndIf}
        ${EndIf}
        ${IUnknown::Release} $0 ""
      ${EndIf}
    ${EndIf}
  ${EndIf}
  ClearErrors
!macroend

!macro KeepDesktopChoice
  ; Adopt a manually restored Velvet shortcut on upgrade, but honour an
  ; explicit /DESKTOP=0 and never infer consent to start at login.
  ${If} $oldDir != ""
  ${AndIf} $desktopFlag != 1
    !insertmacro InspectDesktop
    ${If} $linkState >= 2
      ${GetParameters} $0
      ClearErrors
      ${GetOptions} "$0" "/DESKTOP=" $1
      ${If} ${Errors}
      ${OrIf} $upgradeFrom != ""
        StrCpy $desktopFlag 1
      ${EndIf}
      ClearErrors
    ${EndIf}
  ${EndIf}
!macroend

!macro CheckOpen
  System::Call 'kernel32::CreateMutexW(p 0, i 1, w "${GUARD}") p .r0 ?e'
  Pop $1
  ${If} $1 = 183
  ${OrIf} $0 = 0
    MessageBox MB_ICONEXCLAMATION|MB_OK "请先从托盘菜单退出绮遇，再继续安装或卸载。" /SD IDOK
    SetErrorLevel 1618
    Abort
  ${EndIf}
  ; Keep the mutex until this process ends. The finish page releases it
  ; before launching the application.
  StrCpy $appLock $0
!macroend

!macro SetPaths
  SetShellVarContext current
  SetRegView 64
  !ifdef TESTID
    StrCpy $desktopPath "$INSTDIR\Desktop.lnk"
    StrCpy $legacyMenuPath "$INSTDIR\Start.lnk"
  !else
    StrCpy $desktopPath "$DESKTOP\${APP}.lnk"
    StrCpy $legacyMenuPath "$SMPROGRAMS\${APP}.lnk"
  !endif
!macroend

!macro LoadFlag flag key initial option
  ClearErrors
  ReadRegDWORD $${flag} HKCU "${ARP}" "${key}"
  IfErrors 0 +2
    StrCpy $${flag} ${initial}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} "$0" "/${option}=" $1
  ${IfNot} ${Errors}
    ${If} $1 == "0"
    ${OrIf} $1 == "1"
      StrCpy $${flag} $1
    ${EndIf}
  ${EndIf}
!macroend

; A verified in-app upgrade waits for its caller to release WebView and
; the single-instance mutex. It never terminates a running process.
Function WaitForCaller
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} "$0" "/VELVETUPDATE=" $1
  ${If} ${Errors}
    Return
  ${EndIf}
  IfSilent +2
    Goto invalidCaller
  IntFmt $2 "%u" $1
  StrCmp $2 $1 0 invalidCaller
  StrCmp $1 "0" invalidCaller
  ClearErrors
  ${GetOptions} "$0" "/FROM=" $upgradeFrom
  IfErrors invalidCaller
  StrCmp $upgradeFrom "" invalidCaller
  ClearErrors
  ${GetOptions} "$0" "/REOPEN=" $reopen
  ClearErrors
  System::Call 'kernel32::OpenProcess(i 0x100000, i 0, i r1) p .r2'
  ${If} $2 != 0
    System::Call 'kernel32::WaitForSingleObject(p r2, i 25000) i .r3'
    System::Call 'kernel32::CloseHandle(p r2)'
    ${If} $3 != 0
      SetErrorLevel 1618
      Abort
    ${EndIf}
  ${EndIf}
  Return
  invalidCaller:
    SetErrorLevel 87
    Abort
FunctionEnd

Function .onInit
  Call WaitForCaller
  !insertmacro CheckOpen
  !insertmacro SetPaths
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP|MB_OK "绮遇需要 64 位 Windows 10 或更新版本。" /SD IDOK
    SetErrorLevel 1633
    Abort
  ${EndIf}
  ReadRegDWORD $0 HKLM "SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full" "Release"
  ${If} $0 < 528040
    MessageBox MB_ICONSTOP|MB_OK "请先安装 .NET Framework 4.8，再运行安装向导。" /SD IDOK
    SetErrorLevel 1603
    Abort
  ${EndIf}
  SetRegView 32
  ReadRegStr $0 HKLM "${EDGE}" "pv"
  SetRegView 64
  ${If} $0 == ""
  ${OrIf} $0 == "0.0.0.0"
    ReadRegStr $0 HKCU "${EDGE}" "pv"
    ${If} $0 == ""
    ${OrIf} $0 == "0.0.0.0"
      MessageBox MB_ICONQUESTION|MB_YESNO "绮遇需要 Microsoft Edge WebView2 运行时。现在打开微软官方下载页吗？安装后请重新运行本向导。" /SD IDNO IDNO +2
      ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/"
      SetErrorLevel 1603
      Abort
    ${EndIf}
  ${EndIf}
  ReadRegStr $oldDir HKCU "${ARP}" "InstallLocation"
  ReadRegStr $0 HKCU "${ARP}" "DisplayVersion"
  ${If} $upgradeFrom != ""
    ; Ignore /D in update mode. Do not recreate an uninstalled app or
    ; overwrite a version installed in the meantime.
    StrCmp $oldDir "" stale
    StrCmp $0 $upgradeFrom 0 stale
    ${VersionCompare} "$upgradeFrom" "${VERSION}" $1
    StrCmp $1 2 0 stale
    ReadINIStr $1 "$oldDir\Velvet.install" "App" "Id"
    StrCmp $1 "${SIGN}" 0 stale
    ReadINIStr $1 "$oldDir\Velvet.install" "App" "Version"
    StrCmp $1 $upgradeFrom 0 stale
    IfFileExists "$oldDir\Velvet.exe" 0 stale
    IfFileExists "$oldDir\Uninstall.exe" 0 stale
    StrCpy $INSTDIR $oldDir
    ReadRegDWORD $desktopFlag HKCU "${ARP}" "Desktop"
    ReadRegDWORD $loginFlag HKCU "${ARP}" "AutoRun"
    !insertmacro KeepDesktopChoice
    Return
    stale:
      SetErrorLevel 1638
      Abort
  ${EndIf}
  ${If} $0 != ""
    ${VersionCompare} "$0" "${VERSION}" $1
    ${If} $1 = 1
      MessageBox MB_ICONSTOP|MB_OK "本机已安装较新的绮遇，请使用最新安装包。" /SD IDOK
      SetErrorLevel 1638
      Abort
    ${EndIf}
  ${EndIf}
  !insertmacro LoadFlag desktopFlag "Desktop" 1 "DESKTOP"
  !insertmacro LoadFlag loginFlag "AutoRun" 0 "AUTORUN"
  !insertmacro KeepDesktopChoice
FunctionEnd

Function FinishLabels
  ; Paint both labels directly on the solid finish page, including WM_PRINT.
  ${NSD_RemoveExStyle} $mui.FinishPage.Title ${WS_EX_TRANSPARENT}
  ${NSD_RemoveExStyle} $mui.FinishPage.Text ${WS_EX_TRANSPARENT}
FunctionEnd

Function Choices
  !insertmacro MUI_HEADER_TEXT "绮遇 Velvet" "安装后可继续使用本机已有的造型、金币和进度。"
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:立即安装"
  GetDlgItem $0 $HWNDPARENT 2
  SendMessage $0 ${WM_SETTEXT} 0 "STR:取消"
  nsDialogs::Create 1018
  Pop $0
  ${NSD_CreateLabel} 0 3u 100% 11u "安装位置"
  Pop $1
  ${NSD_CreateDirRequest} 0 17u 79% 15u "$INSTDIR"
  Pop $destEdit
  ${NSD_CreateBrowseButton} 81% 16u 19% 17u "浏览…"
  Pop $1
  ${NSD_OnClick} $1 BrowseFolder
  ${NSD_CreateCheckbox} 0 45u 100% 13u "创建桌面快捷方式"
  Pop $desktopBox
  ${NSD_SetState} $desktopBox $desktopFlag
  ${NSD_CreateCheckbox} 0 64u 100% 13u "登录 Windows 时自动启动"
  Pop $loginBox
  ${NSD_SetState} $loginBox $loginFlag
  ${NSD_CreateLabel} 0 92u 100% 26u "覆盖安装沿用原选项并更新已有桌面快捷方式，无需取消勾选。卸载后保留存档。"
  Pop $1
  SetCtlColors $1 73575C transparent
  !ifdef TESTID
    ; The test wizard is rendered offscreen with isolated settings.
    System::Call 'user32::SetWindowPos(p $HWNDPARENT, p 0, i -6400, i -4100, i 0, i 0, i 0x15)'
  !endif
  nsDialogs::Show
FunctionEnd

Function BrowseFolder
  Pop $0
  ${NSD_GetText} $destEdit $0
  nsDialogs::SelectFolderDialog "选择绮遇的安装位置" "$0"
  Pop $1
  ${If} $1 != "error"
    ${If} $1 != $oldDir
      ${GetFileName} "$1" $2
      ${If} $2 != "Velvet Companion"
        StrCpy $1 "$1\Velvet Companion"
      ${EndIf}
    ${EndIf}
    ${NSD_SetText} $destEdit "$1"
  ${EndIf}
FunctionEnd

Function LeaveChoices
  ${NSD_GetText} $destEdit $INSTDIR
  ${NSD_GetState} $desktopBox $desktopFlag
  ${NSD_GetState} $loginBox $loginFlag
  Call ValidateDir
  ${If} $problem != ""
    MessageBox MB_ICONEXCLAMATION|MB_OK "$problem"
    Abort
  ${EndIf}
FunctionEnd

; Do not follow a newly substituted junction into an unrelated folder.
!macro CheckLink dir label
  System::Call 'kernel32::GetFileAttributesW(w "${dir}") i .r3'
  ${If} $3 != -1
    IntOp $3 $3 & 0x400
    ${If} $3 != 0
      Goto ${label}
    ${EndIf}
  ${EndIf}
!macroend

Function ValidateDir
  StrCpy $problem "请指定完整的本地安装路径，并选择单独的文件夹。"
  StrCpy $0 "$INSTDIR" 2 1
  StrCmp $0 ":\" 0 invalid
  ClearErrors
  ; Resolve the path even if the chosen parent has not been created yet.
  System::Call 'kernel32::GetFullPathNameW(w "$INSTDIR", i 1024, w .r1, p 0) i .r0'
  IntCmp $0 0 invalid invalid +1
  IntCmp $0 1024 invalid +1 invalid
  StrCpy $INSTDIR $1
  StrCpy $0 "$INSTDIR" 1 -1
  StrCmp $0 "\" 0 +2
    StrCpy $INSTDIR "$INSTDIR" -1
  StrLen $0 "$INSTDIR"
  IntCmp $0 3 invalid invalid +1
  IntCmp $0 188 +1 +1 invalid
  !insertmacro CheckLink "$INSTDIR" invalid
  !insertmacro CheckLink "$INSTDIR\assets" invalid
  ${If} $oldDir != ""
  ${AndIf} $oldDir != $INSTDIR
  ${AndIf} ${FileExists} "$oldDir\Uninstall.exe"
    StrCpy $problem "已安装在 $oldDir。覆盖升级请沿用此路径。更改位置前请先卸载，个人存档会保留。"
    Return
  ${EndIf}
  ${If} $oldDir == $INSTDIR
    ReadINIStr $0 "$INSTDIR\Velvet.install" "App" "Id"
    StrCmp $0 "${SIGN}" valid
  ${EndIf}
  ; A fresh installation can only claim an empty folder.
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*.*"
  IfErrors valid
  again:
    StrCmp $1 "." next
    StrCmp $1 ".." next
    StrCmp $1 "" done
    FindClose $0
    StrCpy $problem "此文件夹已有其他文件。请另选空目录，原解压版和个人文件将保留。"
    Return
  next:
    FindNext $0 $1
    IfErrors done again
  done:
    FindClose $0
  valid:
    StrCpy $problem ""
  invalid:
FunctionEnd

; The only paths the installer owns, shared by upgrades, rollback and removal.
!macro EachFile action
  !insertmacro ${action} "Velvet.exe"
  !insertmacro ${action} "README.txt"
  !insertmacro ${action} "THIRD-PARTY.txt"
  !insertmacro ${action} "WebView2-LICENSE.txt"
  !insertmacro ${action} "WebView2-NOTICE.txt"
  !insertmacro ${action} "Microsoft.Web.WebView2.Core.dll"
  !insertmacro ${action} "Microsoft.Web.WebView2.Wpf.dll"
  !insertmacro ${action} "WebView2Loader.dll"
  !insertmacro ${action} "assets\Velvet.html"
  !insertmacro ${action} "Velvet.install"
  !insertmacro ${action} "Uninstall.exe"
!macroend

!macro BackupOne path
  System::Call 'kernel32::GetFileAttributesW(w "$INSTDIR\${path}") i .r3'
  ${If} $3 != -1
    ; Never move a directory, link or read-only item found at a managed
    ; file path. Relocating it could strand private contents in staging.
    IntOp $3 $3 & 0x411
    IntCmp $3 0 +1 restore restore
    ClearErrors
    Rename "$INSTDIR\${path}" "$backup\${path}"
    IfErrors restore
  ${EndIf}
!macroend
!macro PutOne path
  Rename "$staged\${path}" "$INSTDIR\${path}"
  IfErrors rollback
!macroend
!macro RestoreOne path
  IfFileExists "$backup\${path}" 0 +2
  Rename "$backup\${path}" "$INSTDIR\${path}"
!macroend
!macro DropOne path
  Delete "$INSTDIR\${path}"
!macroend
!macro DiscardOne path
  Delete "$backup\${path}"
!macroend
!macro ClearOne path
  Delete "$staged\${path}"
!macroend
; Earlier installers recorded ownership of a Start menu link. Check its
; current target before retiring it so a user replacement is left alone.
!macro RetireStartMenuLink
  ReadRegDWORD $0 HKCU "${ARP}" "StartMenu"
  ${If} $0 = 1
  ${AndIf} ${FileExists} "$legacyMenuPath"
    !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLink} r0 ""
    ${If} $0 P<> 0
      ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
      ${If} $1 P<> 0
        ${IPersistFile::Load} $1 '("$legacyMenuPath",0).r2'
        ${IUnknown::Release} $1 ""
        ${If} $2 = 0
          ${IShellLink::GetPath} $0 '(.r3,${NSIS_MAX_STRLEN},0,0).r2'
          ${If} $2 = 0
          ${AndIf} $3 == "$INSTDIR\${EXE}"
            ${IShellLink::GetArguments} $0 '(.r3,${NSIS_MAX_STRLEN}).r2'
            ${If} $2 = 0
            ${AndIf} $3 == ""
              Delete "$legacyMenuPath"
            ${EndIf}
          ${EndIf}
        ${EndIf}
      ${EndIf}
      ${IUnknown::Release} $0 ""
    ${EndIf}
  ${EndIf}
  DeleteRegValue HKCU "${ARP}" "StartMenu"
  ClearErrors
!macroend

Section "绮遇"
  Call ValidateDir
  ${If} $problem != ""
    MessageBox MB_ICONEXCLAMATION|MB_OK "$problem" /SD IDOK
    SetErrorLevel 1603
    Abort
  ${EndIf}
  !insertmacro SetPaths
  !insertmacro InspectDesktop
  ${If} $desktopFlag = 1
  ${AndIf} $linkState = -1
    MessageBox MB_ICONSTOP|MB_OK "无法更新桌面快捷方式。请检查同名目录、文件类型或写入权限，原有文件未改动。" /SD IDOK
    SetErrorLevel 1603
    Abort
  ${EndIf}
  ; Stage on the installation volume and keep the previous files until all
  ; new files have landed. A failed rename restores the old installation.
  ClearErrors
  CreateDirectory "$INSTDIR"
  IfErrors failed
  GetTempFileName $staged "$INSTDIR"
  IfErrors failed
  GetTempFileName $backup "$INSTDIR"
  IfErrors failed
  Delete "$staged"
  Delete "$backup"
  CreateDirectory "$backup\assets"
  SetOutPath "$staged"
  IfErrors cleanup
  File "${BASE}\Velvet.exe"
  File "${BASE}\README.txt"
  File "${BASE}\THIRD-PARTY.txt"
  File "${BASE}\Microsoft.Web.WebView2.Core.dll"
  File "${BASE}\Microsoft.Web.WebView2.Wpf.dll"
  File "${BASE}\WebView2Loader.dll"
  File "${BASE}\WebView2-LICENSE.txt"
  File "${BASE}\WebView2-NOTICE.txt"
  WriteUninstaller "$staged\Uninstall.exe"
  WriteINIStr "$staged\Velvet.install" "App" "Id" "${SIGN}"
  WriteINIStr "$staged\Velvet.install" "App" "Version" "${VERSION}"
  SetOutPath "$staged\assets"
  File "${BASE}\assets\Velvet.html"
  SetOutPath "$INSTDIR"
  CreateDirectory "$INSTDIR\assets"
  IfErrors cleanup
  ${If} $desktopFlag = 1
    ; Create a clean link, without inheriting stale arguments or icon paths.
    CreateShortcut "$staged\Desktop.lnk" "$INSTDIR\Velvet.exe" "" "$INSTDIR\Velvet.exe" 0 SW_SHOWNORMAL "" "打开绮遇"
    IfErrors cleanup
  ${EndIf}
  !insertmacro EachFile BackupOne
  !insertmacro EachFile PutOne
  ${If} $desktopFlag = 1
    ; Replace only the directory entry. The desktop may be on a different volume.
    System::Call 'kernel32::MoveFileExW(w "$staged\Desktop.lnk", w "$desktopPath", i 0xB) i .r3'
    IntCmp $3 0 rollback
  ${EndIf}
  WriteRegStr HKCU "${ARP}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${ARP}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${ARP}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${ARP}" "DisplayIcon" '"$INSTDIR\Velvet.exe",0'
  WriteRegStr HKCU "${ARP}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${ARP}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKCU "${ARP}" "URLInfoAbout" "${SITE}"
  WriteRegStr HKCU "${ARP}" "Publisher" "HeGuanhao"
  WriteRegDWORD HKCU "${ARP}" "NoModify" 1
  WriteRegDWORD HKCU "${ARP}" "NoRepair" 1
  WriteRegDWORD HKCU "${ARP}" "EstimatedSize" ${APP_KB}
  IfErrors rollback
  ReadRegDWORD $0 HKCU "${ARP}" "Desktop"
  ${If} $desktopFlag != 1
  ${AndIf} $0 = 1
  ${AndIf} $linkState = 3
    Delete "$desktopPath"
  ${EndIf}
  WriteRegDWORD HKCU "${ARP}" "Desktop" $desktopFlag
  !insertmacro RetireStartMenuLink
  ${If} $loginFlag = 1
    WriteRegStr HKCU "${RUN}" "VelvetCompanion" '"$INSTDIR\Velvet.exe"'
  ${Else}
    ReadRegStr $0 HKCU "${RUN}" "VelvetCompanion"
    StrCmp $0 '"$INSTDIR\Velvet.exe"' 0 +2
      DeleteRegValue HKCU "${RUN}" "VelvetCompanion"
  ${EndIf}
  WriteRegDWORD HKCU "${ARP}" "AutoRun" $loginFlag
  !insertmacro EachFile DiscardOne
  RMDir "$backup\assets"
  RMDir "$backup"
  RMDir "$staged\assets"
  RMDir "$staged"
  System::Call 'kernel32::ReleaseMutex(p $appLock)'
  System::Call 'kernel32::CloseHandle(p $appLock)'
  SetErrorLevel 0
  Goto success
  rollback:
    !insertmacro EachFile DropOne
  restore:
    !insertmacro EachFile RestoreOne
  cleanup:
    SetOutPath "$TEMP"
    Delete "$staged\Desktop.lnk"
    !insertmacro EachFile ClearOne
    RMDir "$staged\assets"
    RMDir "$staged"
    RMDir "$backup\assets"
    RMDir "$backup"
  failed:
    MessageBox MB_ICONSTOP|MB_OK "安装失败，请检查所选目录的写入权限、磁盘空间，并确认游戏已退出。" /SD IDOK
    SetErrorLevel 1603
    Abort
  success:
    ${If} $upgradeFrom != ""
    ${AndIf} $reopen == "1"
      !ifdef TESTID
        ; The isolated upgrade suite must never launch a player's profile.
        WriteINIStr "$INSTDIR\reopen.test" "Upgrade" "Target" "$INSTDIR\Velvet.exe"
      !else
        Exec '"$INSTDIR\Velvet.exe"'
        IfErrors 0 +2
          SetErrorLevel 1603
      !endif
    ${EndIf}
SectionEnd

Function un.onInit
  !insertmacro CheckOpen
  !insertmacro SetPaths
  ReadRegStr $oldDir HKCU "${ARP}" "InstallLocation"
  StrCmp $oldDir "$INSTDIR" 0 unsafe
  !insertmacro CheckLink "$INSTDIR" unsafe
  !insertmacro CheckLink "$INSTDIR\assets" unsafe
  ReadINIStr $0 "$INSTDIR\Velvet.install" "App" "Id"
  StrCmp $0 "${SIGN}" ok
  unsafe:
    MessageBox MB_ICONSTOP|MB_OK "安装目录与记录不一致，未删除任何文件。请用安装包修复。" /SD IDOK
    SetErrorLevel 1603
    Abort
  ok:
FunctionEnd

Section "Uninstall"
  SetOutPath "$TEMP"
  ; Finish all potentially blocked renames before removing registration
  ; or shortcuts. The manifest and uninstaller are part of the same set.
  ClearErrors
  GetTempFileName $backup "$INSTDIR"
  IfErrors failed
  Delete "$backup"
  CreateDirectory "$backup\assets"
  IfErrors failed
  !insertmacro EachFile BackupOne
  ReadRegDWORD $0 HKCU "${ARP}" "Desktop"
  ${If} $0 = 1
    !insertmacro InspectDesktop
    ${If} $linkState = 3
      Delete "$desktopPath"
    ${EndIf}
  ${EndIf}
  !insertmacro RetireStartMenuLink
  ReadRegStr $0 HKCU "${RUN}" "VelvetCompanion"
  StrCmp $0 '"$INSTDIR\Velvet.exe"' 0 +2
    DeleteRegValue HKCU "${RUN}" "VelvetCompanion"
  !insertmacro EachFile DiscardOne
  RMDir "$backup\assets"
  RMDir "$backup"
  RMDir "$INSTDIR\assets"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${ARP}"
  !ifdef TESTID
    DeleteRegKey /ifempty HKCU "${RUN}"
    DeleteRegKey /ifempty HKCU "Software\VelvetCompanion.Tests.${TESTID}"
  !endif
  SetErrorLevel 0
  Goto done
  restore:
    !insertmacro EachFile RestoreOne
    RMDir "$backup\assets"
    RMDir "$backup"
  failed:
    MessageBox MB_ICONSTOP|MB_OK "卸载未完成。请关闭占用游戏文件的程序，检查文件权限后重试。已保留卸载入口和个人存档。" /SD IDOK
    SetErrorLevel 1603
    Abort
  done:
SectionEnd
