import type { Video } from '@shared/api'
import { formatDuration } from '@shared/format-duration'

/** The line below the title of a video. */
export function videoFacts({ channel, durationSeconds, chapters }: Video, extra?: string): string {
  const length = durationSeconds !== null && formatDuration(durationSeconds)
  const count = chapters > 0 && (chapters === 1 ? '1 chapter' : `${chapters} chapters`)
  return [channel, length, count, extra].filter(Boolean).join(', ')
}
