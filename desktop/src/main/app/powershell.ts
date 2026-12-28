import { spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'

/** Asks Windows for what Electron does not know, with the PowerShell that is a part of Windows. */
export function startPowerShell(script: string): ChildProcess {
  const windows = process.env['SystemRoot'] ?? 'C:\\Windows'
  const program = join(windows, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const encoded = Buffer.from(script, 'utf16le').toString('base64')
  const args = ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encoded]
  return spawn(program, args, {
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
}
