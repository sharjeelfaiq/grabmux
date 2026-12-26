import { join } from 'node:path'
import { app, dialog } from 'electron'
import type { Database } from 'better-sqlite3'
import { GoodCopies } from '@shared/backend/database/good-copies'
import { DamagedDatabase, replaceDamaged } from '@shared/backend/database/open-safely'
import { damagedTexts } from '@shared/ui/damaged'
import { databaseFiles, openDatabase } from './open-database'

/** Opens the settings and lists. If they are damaged, the user decides. Undefined ends Grabmux. */
export function openOrAsk(): Database | undefined {
  const file = join(app.getPath('userData'), 'grabmux.db')
  for (;;) {
    try {
      const database = openDatabase(file)
      new GoodCopies(database, databaseFiles, file).start()
      app.once('quit', () => database.close())
      return database
    } catch (error) {
      if (!(error instanceof DamagedDatabase)) throw error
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
