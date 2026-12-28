import type { AiSetup } from '@shared/api'
import { commandFile } from '../app/command-file'

/** What the user pastes into an AI app. It names the whole path, so no terminal has to know it. */
export function aiSetup(isPackaged: boolean): AiSetup {
  const command = commandFile(isPackaged)
  return {
    desktop: JSON.stringify({ mcpServers: { grabmux: { command, args: ['mcp'] } } }, null, 2),
    code: `claude mcp add --scope user grabmux -- "${command}" mcp`,
  }
}
