import { join } from 'node:path'
import { app } from 'electron'
import type { EngineFolders } from './store'

export function engineFolders(): EngineFolders {
  return {
    bundled: app.isPackaged
      ? join(process.resourcesPath, 'engines')
      : join(app.getAppPath(), 'vendor'),
    data: join(app.getPath('userData'), 'engines'),
  }
}
