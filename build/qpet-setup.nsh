!ifndef BUILD_UNINSTALLER
  ; New installations default to the current account. Upgrades inherit the
  ; existing scope, so an all-users install is not duplicated under AppData.
  !macro customInstallMode
    ${If} $hasPerMachineInstallation == "1"
    ${AndIf} $hasPerUserInstallation == "0"
      StrCpy $isForceMachineInstall "1"
    ${Else}
      StrCpy $isForceCurrentInstall "1"
    ${EndIf}
  !macroend

  ; Supply the standard directory page ourselves so Leave can reject a bad
  ; destination before electron-builder closes QPet or removes the old copy.
  !macro customPageAfterChangeDir
    Var qpetSelection
    !define MUI_DIRECTORYPAGE_VARIABLE $qpetSelection
    !define MUI_PAGE_CUSTOMFUNCTION_PRE QPetDirectoryPre
    !define MUI_PAGE_CUSTOMFUNCTION_LEAVE QPetDirectoryLeave
    !insertmacro MUI_PAGE_DIRECTORY

    ; Preserve the builder's shortcut handling for a change of directory.
    !define allowToChangeInstallationDirectory

    Function QPetDirectoryPre
      ${If} ${isUpdated}
        Abort
      ${EndIf}
      StrCpy $qpetSelection $INSTDIR
    FunctionEnd

    Function QPetDirectoryLeave
      ; The edit control can be newer than the directory page variable.
      ${NSD_GetText} $mui.DirectoryPage.Directory $INSTDIR
      Call QPetChooseFolder
      Call QPetCheckFolder
      IfErrors 0 +2
        Abort
    FunctionEnd
  !macroend

  !macro customHeader
    Function QPetChooseFolder
      ; Only the final component counts. Never install into a parent just
      ; because its path happens to contain the word "qpet".
      StrCmp $INSTDIR "" done
      StrCpy $0 $INSTDIR 1 -1
      ${If} $0 == "\"
        StrCpy $INSTDIR $INSTDIR -1
      ${EndIf}
      ${GetFileName} "$INSTDIR" $0
      ${If} $0 != "${APP_FILENAME}"
      ${AndIf} $INSTDIR != $perUserInstallationFolder
      ${AndIf} $INSTDIR != $perMachineInstallationFolder
        StrCpy $INSTDIR "$INSTDIR\${APP_FILENAME}"
      ${EndIf}
    done:
    FunctionEnd

    Function QPetCheckFolder
      ClearErrors
      StrCmp $INSTDIR "" unwritable
      CreateDirectory "$INSTDIR"
      IfErrors unwritable
      ; Test the actual destination with this process's permissions. NSIS
      ; creates a unique empty file, so no existing file is ever truncated.
      GetTempFileName $0 "$INSTDIR"
      IfErrors unwritable
      Delete "$0"
      IfErrors unwritable

      ; The uninstaller owns the entire folder. Keep unrelated data out.
      IfFileExists "$INSTDIR\${UNINSTALL_FILENAME}" ready
      System::Call 'shlwapi::PathIsDirectoryEmptyW(w "$INSTDIR") i .r0'
      StrCmp $0 1 ready
      StrCpy $1 "This folder already contains other files. Choose an empty folder for QPet."
      ${If} $LANGUAGE == 2052
      ${OrIf} $LANGUAGE == 1028
        StrCpy $1 "这个目录中已有其他文件。请为 QPet 选择一个空目录。"
      ${EndIf}
      Goto invalid

    unwritable:
      StrCpy $1 "QPet cannot write to this folder. Pick a writable folder or keep the default location."
      ${If} $LANGUAGE == 2052
      ${OrIf} $LANGUAGE == 1028
        StrCpy $1 "QPet 无法写入这个目录。请使用默认位置，或选择有写入权限的文件夹。"
      ${EndIf}
    invalid:
      MessageBox MB_OK|MB_ICONEXCLAMATION "$1$\r$\n$\r$\n$INSTDIR" /SD IDOK
      SetErrors
      Return
    ready:
      ClearErrors
    FunctionEnd

    ; Silent installs and --updated skip the directory page. Check the final
    ; path before the install section, leaving per-machine elevation to NSIS.
    Section "-QPet directory check"
      ${If} ${Silent}
      ${AndIf} $hasPerMachineInstallation == "1"
      ${AndIfNot} ${UAC_IsAdmin}
        Return
      ${EndIf}
      Call QPetCheckFolder
      ${If} ${Errors}
        SetErrorLevel 5
        Quit
      ${EndIf}
    SectionEnd
  !macroend
!endif
