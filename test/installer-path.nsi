; Compile this probe with the same installer hooks, but no uninstall,
; registry, shortcut, elevation or application code.
Unicode true
Name "QPet folder check"
OutFile "${OUT}\check.exe"
RequestExecutionLevel user
!include MUI2.nsh
!include FileFunc.nsh
!include nsDialogs.nsh
!define APP_FILENAME "qpet"
!define UNINSTALL_FILENAME "Uninstall QPet.exe"
!define isUpdated "0 = 1"
!define UAC_IsAdmin "0 = 1"
Var hasPerMachineInstallation
Var hasPerUserInstallation
Var isForceMachineInstall
Var isForceCurrentInstall
Var perMachineInstallationFolder
Var perUserInstallationFolder
!include "${HOOK}"
!insertmacro customPageAfterChangeDir
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "SimpChinese"

Function .onInit
  ; Match electron-builder's hook spelling and exercise the default and
  ; existing all-users cases without actually requesting elevation.
  !ifmacrondef customInstallmode
    !error "Install mode hook missing"
  !endif
  StrCpy $hasPerUserInstallation "0"
  StrCpy $hasPerMachineInstallation "1"
  !insertmacro customInstallMode
  ${If} $isForceMachineInstall != "1"
    SetErrorLevel 10
    Quit
  ${EndIf}
  StrCpy $hasPerMachineInstallation "0"
  StrCpy $isForceMachineInstall "0"
  !insertmacro customInstallMode
  ${If} $isForceCurrentInstall != "1"
  ${OrIf} $isForceMachineInstall != "0"
    SetErrorLevel 11
    Quit
  ${EndIf}
  StrCpy $perMachineInstallationFolder ""
  StrCpy $perUserInstallationFolder ""
  ; /select mirrors the folder picker. Otherwise use the explicit /D path.
  ${GetParameters} $0
  ${GetOptions} "$0" "/select" $1
  ${IfNot} ${Errors}
    Call QPetChooseFolder
  ${EndIf}
FunctionEnd

!insertmacro customHeader

Section "mock install"
  ; A failed check must exit before reaching this section.
  FileOpen $0 "$EXEDIR\reached.txt" w
  FileWriteUTF16LE $0 "$INSTDIR"
  FileClose $0
SectionEnd
