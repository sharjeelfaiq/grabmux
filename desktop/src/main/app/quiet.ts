import { createInterface } from 'node:readline'
import { startPowerShell } from './powershell'

/** Whether a sound would disturb now. Older versions of Windows do not say it. */
export type Quiet = 'quiet' | 'free' | 'unknown'
export type AskQuiet = () => Promise<Quiet>

/** A sound that comes later than this belongs to nothing any more. */
const PATIENCE_MS = 5000
/** A program that crashed in a call may seem to be in it for ever. */
const LONGEST_CALL_HOURS = 12

/**
 * Windows notes since when a program uses the microphone, and puts 0 for the end while it still does.
 * Nothing else is read there. The mode is 0 unless Do not disturb is on, also when Windows has switched
 * it on for Focus, a game or a presentation.
 */
const SCRIPT = `
$ErrorActionPreference = 'Stop'
$programs = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\microphone'
$since = (Get-Date).AddHours(-${LONGEST_CALL_HOURS}).ToFileTimeUtc()
$calls = Get-ChildItem $programs -Recurse -ErrorAction SilentlyContinue | Where-Object {
  $_.GetValue('LastUsedTimeStop') -eq 0 -and $_.GetValue('LastUsedTimeStart') -gt $since
}
if ($calls) { 'quiet'; exit }
$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime]
$mode = [Windows.UI.Notifications.ToastNotificationManager]::GetDefault().NotificationMode
if ($null -eq $mode) { 'unknown' } elseif ([int]$mode -eq 0) { 'free' } else { 'quiet' }`

const isAnswer = (line: string): line is Quiet => /^(quiet|free|unknown)$/.test(line)

/** Without an answer from Windows, nobody knows. */
export const askWindows =
  (start = () => startPowerShell(SCRIPT)): AskQuiet =>
  () =>
    new Promise((answer) => {
      const child = start()
      const timer = setTimeout(() => end('unknown'), PATIENCE_MS)
      const end = (quiet: Quiet) => {
        clearTimeout(timer)
        answer(quiet)
        child.kill()
      }
      child.once('error', () => end('unknown'))
      child.once('close', () => end('unknown'))
      if (!child.stdout) return
      createInterface({ input: child.stdout }).on('line', (line) => {
        const said = line.trim()
        if (isAnswer(said)) end(said)
      })
    })

/** Window tests say themselves what Windows would. */
export function askQuiet(isPackaged: boolean): AskQuiet {
  const said = isPackaged ? undefined : process.env['GRABMUX_TEST_QUIET']
  return said && isAnswer(said) ? () => Promise.resolve(said) : askWindows()
}
