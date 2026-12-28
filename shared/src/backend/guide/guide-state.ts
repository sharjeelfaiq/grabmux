import { z } from 'zod'
import { hintIdSchema, wishSchema, type HintId } from '@shared/facts/guide/hints'

/** What the device remembers for its hints. One part that makes no sense begins anew. */
export const guideStateSchema = z.object({
  /** The version whose news the user has seen. Null before Grabmux has ever thought about it. */
  seen: z.string().nullable().catch(null).default(null),
  /** Hints that never come again: closed, used, or shown often enough. */
  ended: z.array(hintIdSchema).catch([]).default([]),
  /** On which days each hint was shown, like 2026-12-28. */
  days: z.partialRecord(hintIdSchema, z.array(z.string())).catch({}).default({}),
  /** How many times one link was pasted. */
  pastes: z.number().catch(0).default(0),
  /** When the last single links were pasted, in milliseconds. */
  singles: z.array(z.number()).catch([]).default([]),
  hasWatched: z.boolean().catch(false).default(false),
  /** The own choices of the last videos, as long as they were the same. */
  same: z.object({ wish: wishSchema, times: z.number() }).nullable().catch(null).default(null),
})
export type GuideState = z.infer<typeof guideStateSchema>

/** These hints never come again: closed, their button was pressed, or the user knows the function. */
export function endHints(settings: { guide: GuideState }, ids: readonly HintId[]): void {
  const { guide } = settings
  const ended = [...new Set([...guide.ended, ...ids])]
  if (ended.length > guide.ended.length) settings.guide = { ...guide, ended }
}
