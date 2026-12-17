Target amd64-unicode
Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetCompressor zlib
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define APP "Messenger Retro"
!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\MessengerRetro"
!define MUI_ICON "payload\resources\app\Messenger.ico"
!define MUI_UNICON "payload\resources\app\Messenger.ico"
Name "${APP} ${VERSION}"
OutFile "Messenger-Retro.exe"
InstallDir "$LOCALAPPDATA\Programs\${APP}"
BrandingText "${APP} · ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APP}"
VIAddVersionKey "FileDescription" "Instalador de ${APP}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Messenger Retro. Los recursos pertenecen a sus titulares."
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TEXT "Este instalador agrega ${APP} a tu cuenta de Windows y crea un acceso directo en Inicio.$\r$\n$\r$\nGuardá los archivos temporales que quieras conservar y salí de Messenger Retro desde su ícono de la barra de tareas antes de continuar."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP}.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir ${APP}"
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION DesktopShortcut
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Crear un acceso directo en el escritorio"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Esta edición de Messenger Retro requiere Windows de 64 bits."
    Abort
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_OK|MB_ICONSTOP "Esta edición de Messenger Retro requiere Windows 10 o posterior."
    Abort
  ${EndIf}
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\${APP}"
  SetShellVarContext current
  SetRegView 64
FunctionEnd

Function un.onInit
  SetShellVarContext current
  SetRegView 64
  StrCmp $INSTDIR "$LOCALAPPDATA\Programs\${APP}" +2
  Abort
FunctionEnd

!include "Win\COM.nsh"
!include "Win\Propkey.nsh"
!macro AppShortcut LOCATION
  CreateShortcut "${LOCATION}" "$INSTDIR\${APP}.exe"
  ; Match the pinned shortcut with Electron's taskbar group and notification identity.
  System::Call 'shell32::SHGetPropertyStoreFromParsingName(w "${LOCATION}", p 0, i 2, g "${IID_IPropertyStore}", *p .r1)i.r0'
  ${If} $0 = 0
    System::Call '*${SYSSTRUCT_PROPERTYKEY}(${PKEY_AppUserModel_ID})p.r2'
    System::Call '*(&w64 "dev.obolevich.retro.messenger")p.r4'
    System::Call '*(&i2 ${VT_LPWSTR}, &i6 0, p r4, p 0)p.r3'
    ${IPropertyStore::SetValue} $1 '($2,$3)'
    ${IPropertyStore::Commit} $1 ""
    ${IUnknown::Release} $1 ""
    System::Free $2
    System::Free $3
    System::Free $4
  ${EndIf}
!macroend

Function DesktopShortcut
  SetOutPath "$INSTDIR"
  !insertmacro AppShortcut "$DESKTOP\${APP}.lnk"
  WriteRegDWORD HKCU "${UNINST}" "CreatedDesktopShortcut" 1
FunctionEnd

!macro CheckClosed
  IfFileExists "$INSTDIR\${APP}.exe" 0 closed
  testclosed:
  ClearErrors
  FileOpen $0 "$INSTDIR\${APP}.exe" a
  IfErrors inuse
  FileClose $0
  Goto closed
  inuse:
  MessageBox MB_ICONEXCLAMATION|MB_RETRYCANCEL "Salí de ${APP} desde el ícono de la barra de tareas y elegí Reintentar." /SD IDCANCEL IDRETRY testclosed
  Abort
  closed:
!macroend

Section
  !insertmacro CheckClosed
  SetOutPath "$INSTDIR"
  SetOverwrite on
  File /r "payload\*"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  !insertmacro AppShortcut "$SMPROGRAMS\${APP}.lnk"
  WriteRegStr HKCU "${UNINST}" "DisplayName" "${APP}"
  WriteRegStr HKCU "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST}" "DisplayIcon" "$INSTDIR\${APP}.exe"
  WriteRegStr HKCU "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${UNINST}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  !insertmacro CheckClosed
  SetOutPath "$TEMP"
  !include "cleanup.nsh"
  ReadRegDWORD $0 HKCU "${UNINST}" "CreatedDesktopShortcut"
  StrCmp $0 1 0 +2
  Delete "$DESKTOP\${APP}.lnk"
  Delete "$SMPROGRAMS\${APP}.lnk"
  DeleteRegKey HKCU "${UNINST}"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
SectionEnd
