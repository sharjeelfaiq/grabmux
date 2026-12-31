import { app, type BrowserWindow } from 'electron'

/** Hands files to the program that the user drags them to. The first one lends its icon. */
export async function dragFiles(
  files: string[],
  window: () => BrowserWindow | undefined,
): Promise<void> {
  const [file = ''] = files
  const icon = await app.getFileIcon(file)
  window()?.webContents.startDrag({ file, files, icon })
}
