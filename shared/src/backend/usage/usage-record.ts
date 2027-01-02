import { z } from 'zod'
import type { Database } from '@shared/backend/database/database'

/** Beside the settings of the user, so a backup never takes it along. SettingsStore leaves out names that it does not know. */
const KEY = 'usage'

const recordSchema = z.object({
  /** When Grabmux was first here, in milliseconds. */
  since: z.number(),
  /** The newest version of the question that was on the page. */
  asked: z.number().nullable().catch(null),
  answer: z
    .object({
      isYes: z.boolean(),
      /** Like 2027-1-2. */
      day: z.string(),
      question: z.number(),
    })
    .nullable()
    // What cannot be read is no yes.
    .catch(null),
})
export type UsageRecord = z.infer<typeof recordSchema>

export function readRecord(database: Database): UsageRecord | null {
  const saved = database.prepare('SELECT value FROM settings WHERE key = ?').pluck().get(KEY)
  try {
    return recordSchema.safeParse(JSON.parse(String(saved))).data ?? null
  } catch {
    return null
  }
}

export function saveRecord(database: Database, record: UsageRecord): void {
  database
    .prepare(
      'INSERT INTO settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    )
    .run(KEY, JSON.stringify(record))
}
