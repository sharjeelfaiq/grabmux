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
    Write-Output $last
    # The last one, because the first can be the X of the window.
    $buttons = @($window.FindAll('Descendants', $button))
    $buttons[-1].GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
    exit 0
  }
  Start-Sleep -Milliseconds 300
}
Write-Output "No window said '$Text'. The last one said: $last"
exit 1
