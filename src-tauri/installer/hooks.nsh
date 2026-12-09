; Input Diagnostics Pro NSIS installer hooks
; Configured via tauri.conf.json -> bundle.windows.nsis.installerHooks

; 1. Make the "Create Desktop Shortcut" checkbox on the Finish page checked by default:
!define MUI_FINISHPAGE_SHOWREADME_CHECKED

; 2. Ensure desktop shortcut is created automatically during installation:
!macro NSIS_HOOK_POSTINSTALL
  CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe" "" "$INSTDIR\${MAINBINARYNAME}.exe" 0
  !insertmacro SetLnkAppUserModelId "$DESKTOP\${PRODUCTNAME}.lnk"
!macroend
