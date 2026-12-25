import { readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow, type OpenDialogOptions } from 'electron'

/** A copy of the longest history has a few megabytes, and any file can be chosen. */
const MOST_BYTES = 32 * 1024 * 1024

/** The dialogs of Windows, in front of the window. Null when the user closes one. */
export function createDialogs(window: () => BrowserWindow | undefined) {
  const pick = async (options: OpenDialogOptions): Promise<string | null> => {
    const parent = window()
    const { canceled, filePaths } = parent
      ? await dialog.showOpenDialog(parent, options)
      : await dialog.showOpenDialog(options)
    return canceled ? null : (filePaths[0] ?? null)
  }
  return {
    pickFolder: (current: string) =>
      pick({
        title: 'Choose where to save videos',
        defaultPath: current,
        properties: ['openDirectory'],
      }),
    pickSessionFile: () =>
      pick({
        title: 'Choose the cookies.txt file of your spare account',
        filters: [{ name: 'Cookie file', extensions: ['txt'] }],
        properties: ['openFile', 'dontAddToRecent'],
      }),
    pickText: async () => {
      const file = await pick({
        title: 'Choose a copy from Grabmux',
        filters: [{ name: 'Copy from Grabmux', extensions: ['json'] }],
        properties: ['openFile', 'dontAddToRecent'],
      })
      if (file === null) return null
      if ((await stat(file)).size > MOST_BYTES) throw new Error('This file is too large')
      return readFile(file, 'utf8')
    },
    /** Answers whether the user chose a place. */
    saveText: async (name: string, text: string) => {
      const options = {
        title: 'Choose where to save the copy',
        defaultPath: join(app.getPath('documents'), name),
        filters: [{ name: 'Copy from Grabmux', extensions: ['json'] }],
      }
      const parent = window()
      const { canceled, filePath } = parent
        ? await dialog.showSaveDialog(parent, options)
        : await dialog.showSaveDialog(options)
      if (canceled || !filePath) return false
      await writeFile(filePath, text)
      return true
    },
  }
}
