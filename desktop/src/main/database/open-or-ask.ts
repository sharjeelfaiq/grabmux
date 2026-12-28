import { join } from 'node:path'
import { app, dialog } from 'electron'
import type { Database } from 'better-sqlite3'
import { GoodCopies } from '@shared/backend/database/good-copies'
import { DamagedDatabase, replaceDamaged } from '@shared/backend/database/open-safely'
import { damagedTexts } from '@shared/ui/problems/damaged'
import { refuseTerminal } from '../terminal/terminals'
import { databaseFiles, openDatabase } from './open-database'

/**
 * Starts Grabmux with its settings and lists. If they are damaged, the user decides. Answers whether it
 * started. A terminal hears at once why not, because nobody may be there to press a button.
 */
export async function openOrAsk(
  start: (database: Database) => void,
  terminal: string | undefined,
): Promise<boolean> {
  try {
    const database = open(terminal === undefined)
    if (database) start(database)
    return database !== undefined
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    if (terminal === undefined) dialog.showErrorBox('Grabmux could not open its settings', reason)
    else {
      const next = 'Open Grabmux, and it asks how to go on.'
      const text = error instanceof DamagedDatabase ? `${next} ${reason}` : reason
      await refuseTerminal(terminal, text).catch(() => undefined)
    }
    return false
  }
}

function open(mayAsk: boolean): Database | undefined {
  const file = join(app.getPath('userData'), 'grabmux.db')
  for (;;) {
    try {
      const database = openDatabase(file)
      new GoodCopies(database, databaseFiles, file).start()
      app.once('quit', () => database.close())
      return database
    } catch (error) {
      if (!mayAsk || !(error instanceof DamagedDatabase)) throw error
      const { copy } = error
      const texts = damagedTexts(copy)
      const buttons = [...(copy ? [texts.useCopy] : []), texts.startNew, 'Close Grabmux']
      const answer = dialog.showMessageBoxSync({
        type: 'warning',
        title: 'Grabmux',
        message: texts.title,
        detail: [texts.message, texts.copy].filter(Boolean).join('\n\n'),
        buttons,
        defaultId: 0,
        cancelId: buttons.length - 1,
        noLink: true,
      })
      if (answer === buttons.length - 1) return undefined
      replaceDamaged(databaseFiles, file, answer === 0 ? copy : undefined)
    }
  }
}
