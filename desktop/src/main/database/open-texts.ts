import { join } from 'node:path'
import { app } from 'electron'
import { TextStore } from '@shared/backend/database/texts'
import { textsIn } from './open-database'

/** What is said in the saved videos. */
export function openTexts(folder: string): TextStore {
  const texts = new TextStore(textsIn(join(folder, 'texts.db')))
  app.once('quit', () => texts.close())
  return texts
}
