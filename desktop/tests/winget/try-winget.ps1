# Installs, updates and removes the published Grabmux with winget, without any question.
# It removes Grabmux from this PC, so it runs only on GitHub's own machines.
param(
  # The folders with the files for winget: an earlier version and the newest one.
  [Parameter(Mandatory)][string]$Old,
  [Parameter(Mandatory)][string]$New,
  # The installer of the newest version, which Grabmux starts when it updates itself.
  [Parameter(Mandatory)][string]$Setup,
  [Parameter(Mandatory)][ValidateSet('administrator', 'user')][string]$As,
  # Gets one line at the end: "passed" or what went wrong.
  [Parameter(Mandatory)][string]$Result
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$noUpdate = -1978335189 # 0x8A15002B: no newer version
# winget trusts its own list, but not files on this PC. For those, Windows asks before it starts a
# program from the internet that is not signed, and nobody is here to answer. This leaves out that
# question for what this script starts, as it is left out for an app from the list.
$env:SEE_MASK_NOZONECHECKS = '1'

function Read-Version($folder) {
  (Select-String -Path "$folder\*.installer.yaml" -Pattern '^PackageVersion: (.+)$').Matches[0].Groups[1].Value
}
function Read-Entry {
  $code = (Select-String -Path "$New\*.installer.yaml" -Pattern '^ProductCode: (.+)$').Matches[0].Groups[1].Value
  Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$code" -ErrorAction SilentlyContinue
}
function Assert($isTrue, $text) {
  if (-not $isTrue) { throw "Wrong: $text" }
  Write-Host "ok: $text"
}
function Invoke-Winget($expected, [string[]]$options) {
  Write-Host "> winget $options"
  $run = Start-Process winget -ArgumentList ($options + '--disable-interactivity') -NoNewWindow -PassThru
  $null = $run.Handle # Without it, the exit code is not kept.
  if (-not $run.WaitForExit(240000)) {
    Get-Process | Where-Object { $_.MainWindowTitle -or $_.Path -like '*Grabmux*' } |
      Format-Table Id, ProcessName, MainWindowTitle | Out-Host
    Stop-Process $run -Force
    throw "winget $($options[0]) did not end. A question may be waiting for an answer."
  }
  Assert ($run.ExitCode -eq $expected) "winget $($options[0]) ended with $expected (it was $($run.ExitCode))"
}
function Install($folder) {
  Invoke-Winget 0 @('install', '--manifest', $folder, '--silent', '--accept-package-agreements', '--accept-source-agreements')
  Assert ((Read-Entry).DisplayVersion -eq (Read-Version $folder)) "version $(Read-Version $folder) is installed"
}
function Uninstall {
  Invoke-Winget 0 @('uninstall', '--manifest', $New, '--silent', '--accept-source-agreements')
  # The uninstaller goes on in a copy of itself.
  $end = (Get-Date).AddSeconds(60)
  while ((Read-Entry) -and (Get-Date) -lt $end) { Start-Sleep 1 }
  Assert (-not (Read-Entry)) 'Grabmux is removed'
  Assert (-not (Test-Path "$program\Grabmux.exe")) 'its files are gone'
}

try {
  $me = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
  $isAdministrator = $me.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  Assert ($isAdministrator -eq ($As -eq 'administrator')) "this runs as: $As"
  $program = "$env:LOCALAPPDATA\Programs\grabmux"
  $newest = Read-Version $New

  Install $Old
  Assert ((Read-Entry).Publisher -eq (Select-String -Path "$New\*.locale.en-US.yaml" -Pattern '^Publisher: (.+)$').Matches[0].Groups[1].Value) 'the publisher is the one in the files'

  # An update also works while Grabmux is open, and keeps its data.
  Start-Process "$program\Grabmux.exe"
  $database = "$env:APPDATA\grabmux\grabmux.db"
  $end = (Get-Date).AddSeconds(60)
  while (-not (Test-Path $database) -and (Get-Date) -lt $end) { Start-Sleep 1 }
  Assert (Test-Path $database) 'Grabmux is open'
  Invoke-Winget 0 @('upgrade', '--manifest', $New, '--silent', '--accept-package-agreements', '--accept-source-agreements')
  Assert ((Read-Entry).DisplayVersion -eq $newest) "winget updated it to $newest"
  Assert (Test-Path $database) 'the settings and the history are still there'
  Uninstall

  # Grabmux updates itself with its own updater, which starts the installer in this way.
  # winget must see the new version, offer no update and not go back to the version it installed.
  Install $Old
  Start-Process $Setup -ArgumentList '--updated', '/S' -Wait
  Assert ((Read-Entry).DisplayVersion -eq $newest) "Grabmux's own updater installed $newest"
  Invoke-Winget $noUpdate @('upgrade', '--manifest', $New, '--silent', '--accept-package-agreements', '--accept-source-agreements')
  Invoke-Winget $noUpdate @('upgrade', '--manifest', $Old, '--silent', '--accept-package-agreements', '--accept-source-agreements')
  Assert ((Read-Entry).DisplayVersion -eq $newest) "$newest is still installed"
  Uninstall
  'passed' | Set-Content $Result
} catch {
  Write-Host "$_"
  "$_" | Set-Content $Result
  exit 1
}
