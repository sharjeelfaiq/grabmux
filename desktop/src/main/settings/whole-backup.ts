import { dirname } from 'node:path'
import { powerSaveBlocker, type OpenDialogOptions } from 'electron'
import type { BackendOptions } from '@shared/backend/options'
import { createKeepAwake } from '../app/keep-awake'
import { folderSource, folderTarget } from './backup-folder'

/** What whole backups need from Windows. "pick" shows a dialog in front of the window. */
export function wholeBackup(
  pick: (options: OpenDialogOptions) => Promise<string | null>,
): NonNullable<BackendOptions['backup']> {
  return {
    pickSource: async () => {
      const folder = await pick({
        title: 'Choose the folder of your backup',
        properties: ['openDirectory', 'dontAddToRecent'],
      })
      return folder === null ? null : folderSource(folder)
    },
    keepAwake: createKeepAwake(powerSaveBlocker),
    target: folderTarget((current) =>
      pick({
        title: 'Choose a folder for the backup',
        ...(current !== null && { defaultPath: dirname(current) }),
        properties: ['openDirectory', 'dontAddToRecent'],
      }),
    ),
  }
}
