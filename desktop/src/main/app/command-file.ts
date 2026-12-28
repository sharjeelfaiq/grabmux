import { join } from 'node:path'

/** The command that lies beside the app (GM-268). */
export const commandFile = (isPackaged: boolean): string =>
  join(
    isPackaged ? process.resourcesPath : join(import.meta.dirname, '..'),
    'command',
    'grabmux.exe',
  )
