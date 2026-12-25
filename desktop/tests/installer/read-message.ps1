# Waits for a window of Grabmux with this text, prints what it says and closes it like a user would.
param([string]$Text)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$every = [Windows.Automation.Condition]::TrueCondition
$button = New-Object Windows.Automation.PropertyCondition(
  [Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
$end = (Get-Date).AddSeconds(90)
$last = ''
while ((Get-Date) -lt $end) {
  $ids = @(Get-Process Grabmux -ErrorAction SilentlyContinue | ForEach-Object Id)
  foreach ($window in [Windows.Automation.AutomationElement]::RootElement.FindAll('Children', $every)) {
    if ($ids -notcontains $window.Current.ProcessId) { continue }
    $words = @($window.Current.Name) + @($window.FindAll('Descendants', $every) | ForEach-Object { $_.Current.Name })
    $last = $words -join ' | '
    if ($last.IndexOf($Text) -lt 0) { continue }
    # The last button, because the first can be the X of the window. It can come a moment later.
    $pressed = $null
    foreach ($found in $window.FindAll('Descendants', $button)) { $pressed = $found }
    $pattern = $null
    if ($pressed -and $pressed.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern, [ref]$pattern)) {
      Write-Output $last
      $pattern.Invoke()
      exit 0
    }
    if ((Get-Date) -gt $end.AddSeconds(-85) -and
      $window.TryGetCurrentPattern([Windows.Automation.WindowPattern]::Pattern, [ref]$pattern)) {
      Write-Output "$last (closed without a button)"
      $pattern.Close()
      exit 0
    }
  }
  Start-Sleep -Milliseconds 300
}
Write-Output "No window said '$Text'. The last one said: $last"
exit 1
