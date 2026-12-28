import { dirname } from 'node:path'
import type { TerminalSetup } from '@shared/api'
import { commandFile } from '../app/command-file'
import { startPowerShell } from '../app/powershell'

/** Public, short and with a free licence. docs/terminal.md has it too. */
const EXAMPLE = 'grabmux "https://www.youtube.com/watch?v=aqz-KE-bpKQ"'

/** Whether terminals that are opened from now on find it. The list of this process can be older. */
const script = (folder: string) => `
$wanted = '${folder.replaceAll("'", "''")}'
$folders = [Environment]::GetEnvironmentVariable('Path', 'User') -split ';'
if ($folders | Where-Object { $_.Trim().TrimEnd('\\') -eq $wanted }) { 'yes' } else { 'no' }
`

/** What Settings says about the command for the terminal. */
export async function terminalSetup(
  isPackaged: boolean,
  start: typeof startPowerShell = startPowerShell,
): Promise<TerminalSetup> {
  const command = commandFile(isPackaged)
  const isOn = await new Promise<boolean>((answer) => {
    let said = ''
    const asked = start(script(dirname(command)))
    asked.stdout?.on('data', (part: Buffer) => (said += part.toString()))
    asked.once('error', () => answer(false))
    asked.once('close', () => answer(said.trim() === 'yes'))
  })
  return { isOn, example: EXAMPLE, switchOn: `& "${command}" --add-to-path` }
}
