# Presses a button in the next message box of Grabmux's uninstaller, like a user would.
param([string]$Button, [string]$Text)
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$ui = [System.Windows.Automation.AutomationElement]
$children = [System.Windows.Automation.TreeScope]::Children
$inside = [System.Windows.Automation.TreeScope]::Descendants
$isBox = New-Object System.Windows.Automation.PropertyCondition($ui::ClassNameProperty, '#32770')
$isButton = New-Object System.Windows.Automation.PropertyCondition($ui::NameProperty, $Button)
$everything = [System.Windows.Automation.Condition]::TrueCondition
$end = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $end) {
  foreach ($box in $ui::RootElement.FindAll($children, $isBox)) {
    $texts = $box.FindAll($inside, $everything) | ForEach-Object { $_.Current.Name }
    $found = $box.FindFirst($inside, $isButton)
    if ($found -and ($texts -join ' ') -like "*$Text*") {
      $found.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
      exit 0
    }
  }
  Start-Sleep -Milliseconds 300
}
Write-Error "No message box with '$Text' and the button '$Button' appeared"
exit 1
