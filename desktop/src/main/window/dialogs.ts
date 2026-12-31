import { readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { app, dialog, type BrowserWindow, type OpenDialogOptions } from 'electron'
import { APP_NAME } from '@shared/app-info'
import { LINK_QUESTION } from '@shared/facts/text/description'
import { decodeText } from '@shared/facts/saved/link-file'
import type { SettingsStore } from '@shared/backend/database/settings'
import type { ChosenFile } from '@shared/backend/options'
import { answerOf, closeQuestion, type CloseAnswer } from './close-guard'

const KINDS = {
  json: { title: 'Choose a copy from Grabmux', filter: 'Copy from Grabmux' },
  txt: { title: 'Choose a text file with links', filter: 'Text file' },
}
type TextEnding = keyof typeof KINDS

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
    pick,
    pickFolder: (current: string) =>
      pick({
        title: 'Choose where to save videos',
        defaultPath: current,
        properties: ['openDirectory'],
      }),
    askToOpen: async (address: string): Promise<boolean> => {
      const question = {
        type: 'question' as const,
        title: APP_NAME,
        message: LINK_QUESTION.title,
        detail: `${address}\n\n${LINK_QUESTION.note}`,
        buttons: [LINK_QUESTION.yes, LINK_QUESTION.no],
        // Enter must not open it by mistake.
        ...{ defaultId: 1, cancelId: 1, noLink: true },
      }
      const parent = window()
      const { response } = parent
        ? await dialog.showMessageBox(parent, question)
        : await dialog.showMessageBox(question)
      return response === 0
    },
    pickSessionFile: async (): Promise<ChosenFile | null> => {
      const path = await pick({
        title: 'Choose the cookies.txt file of your spare account',
        filters: [{ name: 'Cookie file', extensions: ['txt'] }],
        properties: ['openFile', 'dontAddToRecent'],
      })
      if (path === null) return null
      return {
        path,
        name: basename(path),
        delete: () => rm(path, { force: true, maxRetries: 3 }).then(() => true),
        byHand: `It is in ${dirname(path)}. Delete it there, and empty the Recycle Bin.`,
      }
    },
    pickText: async (ending: TextEnding, most: number) => {
      const { title, filter } = KINDS[ending]
      const file = await pick({
        title,
        filters: [{ name: filter, extensions: [ending] }],
        properties: ['openFile', 'dontAddToRecent'],
      })
      if (file === null) return null
      if ((await stat(file)).size > most) throw new Error('This file is too large')
      return { name: basename(file), text: decodeText(await readFile(file)) }
    },
    /** Answers whether the user chose a place. */
    saveText: async (name: string, text: string) => {
      const ending = name.endsWith('.txt') ? 'txt' : 'json'
      const options = {
        title: 'Choose where to save it',
        defaultPath: join(app.getPath('documents'), name),
        filters: [{ name: KINDS[ending].filter, extensions: [ending] }],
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

/** Asks what the close button means. The answer can count for every next time. */
export async function askToClose(
  window: BrowserWindow,
  work: Parameters<typeof closeQuestion>[0],
  settings: Pick<SettingsStore, 'get' | 'set'>,
): Promise<CloseAnswer> {
  // Who has chosen to exit is asked only because of a download or a backup.
  const canRemember = settings.get().whenClosed === 'ask'
  const { response, checkboxChecked } = await dialog.showMessageBox(window, {
    type: 'question',
    title: APP_NAME,
    ...closeQuestion(work),
    ...(canRemember && { checkboxLabel: 'Do the same next time' }),
    noLink: true,
  })
  const answer = answerOf(response)
  if (canRemember && checkboxChecked && answer !== 'stay') settings.set({ whenClosed: answer })
  return answer
}
