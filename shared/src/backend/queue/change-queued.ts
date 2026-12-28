import type { QueueState, RequestInput } from '@shared/api'
import { withOwnPieces, type QualityChoice } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'

type Item = QueueState['items'][number]

/** Which videos of the queue a request changes. */
export const idsToChange = (
  { id, groupId }: RequestInput<'queue:change'>,
  items: readonly Item[],
): number[] =>
  id === null
    ? items
        .filter((item) => item.state === 'waiting' && (!groupId || item.groupId === groupId))
        .map((item) => item.id)
    : [id]

/** What one of them gets. The quality is the nearest one that the video has. */
export function changedChoice(
  { id, subtitles, replacesAll }: RequestInput<'queue:change'>,
  item: Pick<Item, 'videoId' | 'quality' | 'subtitles'>,
  usable: QualityChoice,
) {
  if (id !== null) return { quality: usable, subtitles }
  const { part, name } = item.quality
  if (replacesAll) {
    const isWithout = isMusic(siteOf(item.videoId))
    return {
      quality: part || name ? withOwnPieces(usable, { part, name }) : usable,
      subtitles: isWithout ? undefined : subtitles,
    }
  }
  // The part, the chapters and the subtitles belong to one video.
  return { quality: withOwnPieces(usable, item.quality), subtitles: item.subtitles }
}
