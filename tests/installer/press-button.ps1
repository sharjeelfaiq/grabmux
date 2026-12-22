# Presses a button in the next message box with this text, like a user would.
param([ValidateSet('OK', 'Yes', 'No')][string]$Button, [string]$Text)
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class Boxes {
  delegate bool Each(IntPtr window, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each each, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr parent, Each each, IntPtr data);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr box, int id);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr window, StringBuilder text, int size);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr window, StringBuilder text, int size);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);

  public static bool Press(int button, string wanted) {
    bool isPressed = false;
    EnumWindows((box, _) => {
      var name = new StringBuilder(64);
      GetClassName(box, name, name.Capacity);
      if (name.ToString() != "#32770" || !IsWindowVisible(box)) return true;
      var all = new StringBuilder();
      EnumChildWindows(box, (child, __) => {
        var text = new StringBuilder(1024);
        GetWindowText(child, text, text.Capacity);
        all.Append(text).Append(' ');
        return true;
      }, IntPtr.Zero);
      var found = GetDlgItem(box, button);
      if (found == IntPtr.Zero || all.ToString().IndexOf(wanted) < 0) return true;
      isPressed = PostMessage(found, 0x00F5, IntPtr.Zero, IntPtr.Zero); // BM_CLICK
      return false;
    }, IntPtr.Zero);
    return isPressed;
  }
}
'@
$id = @{ OK = 1; Yes = 6; No = 7 }[$Button]
$end = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $end) {
  if ([Boxes]::Press($id, $Text)) { exit 0 }
  Start-Sleep -Milliseconds 300
}
Write-Host "No message box with '$Text' and the button '$Button' appeared"
exit 1
