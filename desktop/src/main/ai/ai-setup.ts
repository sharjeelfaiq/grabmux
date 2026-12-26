import { join } from 'node:path'
import type { AiSetup } from '@shared/api'

/** What the user pastes into an AI app. It names the whole path, so no terminal has to know it. */
export function aiSetup(isPackaged: boolean): AiSetup {
  const resources = isPackaged ? process.resourcesPath : join(import.meta.dirname, '..')
  const command = join(resources, 'command', 'grabmux.exe')
  return {
    desktop: JSON.stringify({ mcpServers: { grabmux: { command, args: ['mcp'] } } }, null, 2),
    code: `claude mcp add --scope user grabmux -- "${command}" mcp`,
  }
}
