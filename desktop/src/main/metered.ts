import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { Connection, WatchConnection } from '@shared/backend/connection'

const LOOK_EVERY_SECONDS = 3

/**
 * Electron does not know whether Windows calls the connection metered, so the PowerShell that is a
 * part of Windows asks it. It writes the number of the kind of cost whenever that changes, and ends
 * together with Grabmux, also after a crash.
 */
const costScript = (parent: number): string => `
$ErrorActionPreference = 'Stop'
$null = [Windows.Networking.Connectivity.NetworkInformation, Windows.Networking.Connectivity, ContentType=WindowsRuntime]
$last = ''
while (Get-Process -Id ${parent} -ErrorAction SilentlyContinue) {
  $network = [Windows.Networking.Connectivity.NetworkInformation]::GetInternetConnectionProfile()
  $now = if ($network) { [string][int]$network.GetConnectionCost().NetworkCostType } else { '0' }
  if ($now -ne $last) { [Console]::Out.WriteLine($now); $last = $now }
  Start-Sleep -Seconds ${LOOK_EVERY_SECONDS}
}`

/** The numbers of NetworkCostType: unknown, unrestricted, fixed and variable. */
export function connectionOf(cost: string): Connection {
  if (cost === '1') return 'free'
  return cost === '2' || cost === '3' ? 'costs-data' : 'unknown'
}

export function startPowerShell(): ChildProcess {
  const windows = process.env['SystemRoot'] ?? 'C:\\Windows'
  const program = join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const script = Buffer.from(costScript(process.pid), 'utf16le').toString('base64')
  const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', script]
  return spawn(program, args, {
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}

/** Without an answer from Windows, downloads run as usual. */
export const watchMetered =
  (start = startPowerShell): WatchConnection =>
  (tell) => {
    let isWatching = true
    const say = (connection: Connection) => {
      if (isWatching) tell(connection)
    }
    const child = start()
    child.once('error', () => say('unknown'))
    child.once('exit', () => say('unknown'))
    if (child.stdout) {
      createInterface({ input: child.stdout }).on('line', (line) => say(connectionOf(line.trim())))
    }
    return () => {
      isWatching = false
      child.kill()
    }
  }

/** For window tests: the connection is what this file says. */
const watchFile =
  (file: string): WatchConnection =>
  (tell) => {
    let last = ''
    const look = () => {
      const now = readFileSync(file, 'utf8').trim()
      if (now !== last) tell((last = now) as Connection)
    }
    look()
    const timer = setInterval(look, 50)
    return () => clearInterval(timer)
  }

/** Window tests say themselves what the connection costs. */
export function watchConnection(isPackaged: boolean): WatchConnection {
  const file = isPackaged ? undefined : process.env['GRABMUX_TEST_CONNECTION']
  return file ? watchFile(file) : watchMetered()
}
