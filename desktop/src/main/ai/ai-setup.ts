import { join } from 'node:path'
import type { AiSetup } from '@shared/api'
import { commandFile } from '../app/command-file'

/** The setup file for Claude lies beside the command. scripts/build-command.ts makes it. */
export const aiFile = (isPackaged: boolean): string =>
  join(commandFile(isPackaged), '..', 'Grabmux.mcpb')

/**
 * JSON in single quotation marks, as PowerShell needs it for another program. The one that belongs to
 * Windows cuts it at each space, so every letter that is not plain is written with its number.
 */
const forPowerShell = (value: unknown): string =>
  `'${JSON.stringify(value)
    .replace(
      /[^\w{}[\]:,"\\./-]/g,
      (one) => `\\u${one.charCodeAt(0).toString(16).padStart(4, '0')}`,
    )
    .replaceAll('"', '\\"')}'`

/** What the user pastes into an AI app. It names the whole path, so no terminal has to know it. */
export function aiSetup(isPackaged: boolean): AiSetup {
  const command = commandFile(isPackaged)
  const server = { command, args: ['mcp'] }
  const config = encodeURIComponent(Buffer.from(JSON.stringify(server)).toString('base64'))
  // Windows takes both strokes, and a \ would have to be doubled twice.
  const forVsCode = { name: 'grabmux', ...server, command: command.replaceAll('\\', '/') }
  return {
    desktop: JSON.stringify({ mcpServers: { grabmux: server } }, null, 2),
    code: `claude mcp add --scope user grabmux -- "${command}" mcp`,
    cursor: `Start-Process "cursor://anysphere.cursor-deeplink/mcp/install?name=grabmux&config=${config}"`,
    vsCode: `code --add-mcp ${forPowerShell(forVsCode)}`,
  }
}
