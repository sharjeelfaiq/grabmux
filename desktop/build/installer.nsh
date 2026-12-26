; Added to electron-builder's own installer script.

; Windows opens grabmux:// addresses with Grabmux, for this user only. The address comes after
; "--", so nothing in it can act as an option. src/shared/video-link.ts reads it.
!macro customInstall
  WriteRegStr HKCU "Software\Classes\grabmux" "" "URL:${PRODUCT_NAME}"
  WriteRegStr HKCU "Software\Classes\grabmux" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\grabmux\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" -- "%1"'

  ; The command for the terminal is always installed, but a terminal finds it only if the user agrees.
  ; An update and a silent installation ask nothing and change nothing.
  ${ifNot} ${isUpdated}
    MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Do you also want to use Grabmux in a terminal?$\r$\n$\r$\nThis adds the command grabmux for you on this PC. Most people do not need it, and Grabmux works the same without it." /SD IDNO IDNO withoutCommand
      nsExec::Exec '"$INSTDIR\resources\command\grabmux.exe" --add-to-path'
      Pop $R9
    withoutCommand:
  ${endIf}
!macroend

!macro customUnInstall
  ; The installer keeps a copy of itself here for the next update.
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\${APP_PACKAGE_NAME}-updater"
    DeleteRegKey HKCU "Software\Classes\grabmux"
    nsExec::Exec '"$INSTDIR\resources\command\grabmux.exe" --remove-from-path'
    Pop $R9
  ${endIf}

  ; An update also runs the old uninstaller, and it must keep everything.
  ${ifNot} ${isUpdated}
    ; A one-click uninstaller always calls itself silent, so ${Silent} says nothing here.
    ${GetParameters} $R8
    ClearErrors
    ${GetOptions} $R8 "/S" $R9
    ${if} ${Errors}
      MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete the settings, history, logs and YouTube sign-in that Grabmux keeps on this PC?$\r$\n$\r$\nThe videos you saved are not deleted either way." IDNO keepData
        RMDir /r "$APPDATA\${APP_PACKAGE_NAME}"
      keepData:
    ${endIf}
  ${endIf}
!macroend
