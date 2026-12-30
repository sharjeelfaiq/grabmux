import { z } from 'zod'
import type { PlannedFacts } from '@shared/facts/live/planned'

const schema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  /** In seconds. */
  release_timestamp: z.number(),
})

/**
 * When a stream or a premiere starts. The messages of yt-dlp tell the two apart. Undefined if YouTube
 * names no time.
 */
export function plannedFacts(json: string, messages: string): PlannedFacts | undefined {
  const { data } = schema.safeParse(JSON.parse(json))
  if (!data) return undefined
  const { id: videoId, title, release_timestamp: seconds } = data
  return { videoId, title, startsAt: seconds * 1000, isPremiere: /\bPremiere/.test(messages) }
}
