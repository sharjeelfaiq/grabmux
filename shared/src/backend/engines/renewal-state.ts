import { z } from 'zod'
import { siteSchema } from '@shared/facts/sites/site-schema'

/** What Grabmux remembers about renewing its engine by itself. A part that makes no sense begins anew. */
export const renewalStateSchema = z.object({
  /** How the last renewal of each program went. */
  last: z
    .array(
      z.object({
        name: z.enum(['yt-dlp', 'deno']),
        version: z.string(),
        /** The one before. */
        from: z.string(),
        /** In milliseconds. */
        at: z.number(),
        /** It did not work here, so the one before is used. */
        isBad: z.boolean(),
        /** How often the one before was asked, because a video failed. */
        tries: z.number(),
      }),
    )
    .catch([])
    .default([]),
  /** Never installed again by itself, like "yt-dlp 2026.12.30". */
  refused: z.array(z.string()).catch([]).default([]),
  /** The versions that have read a video of each site last. */
  worked: z.partialRecord(siteSchema, z.string()).catch({}).default({}),
  /** How many of the failed videos may still be tried with this version, see queue/after-repair.ts. */
  again: z
    .object({ version: z.string(), left: z.number() })
    .catch({ version: '', left: 0 })
    .default({ version: '', left: 0 }),
})
export type RenewalState = z.infer<typeof renewalStateSchema>
