import { dirname, join } from 'node:path'
import { app } from 'electron'
import type { LicenceName } from '@shared/api'
import { engineFolders } from '../engines/folders'

/** Where each licence text is, in the installed app and in the project. */
export function licenceFiles(): Partial<Record<LicenceName, string>> {
  const { bundled } = engineFolders()
  const own = app.isPackaged
    ? join(process.resourcesPath, 'licences')
    : join(app.getAppPath(), 'out', 'licences')
  return {
    grabmux: join(own, 'grabmux.txt'),
    packages: join(own, 'packages.txt'),
    'yt-dlp': join(bundled, 'licences', 'yt-dlp.txt'),
    deno: join(bundled, 'licences', 'deno.txt'),
    ffmpeg: join(bundled, 'licences', 'ffmpeg.txt'),
    // Electron puts this file beside its program.
    chromium: join(dirname(app.getPath('exe')), 'LICENSES.chromium.html'),
  }
}
