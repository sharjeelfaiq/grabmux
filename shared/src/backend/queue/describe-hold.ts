import type { QueueState } from '@shared/api'
import type { ConnectionGuard } from '@shared/backend/internet/connection'
import { canFetchParts, detailsOfPart } from '@shared/backend/parts/cut-part'
import { estimateDownload } from '@shared/backend/video/estimate-size'
import type { SavedQueueItem } from './queue-store'
import type { QueuedDetails } from './queued-details'

/** Why this one waits for the connection, and how much data it would need. */
export function describeHold(
  id: number,
  item: SavedQueueItem | undefined,
  details: QueuedDetails,
  { reason, isMissing }: ConnectionGuard,
): QueueState['hold'] {
  const known = details.find(id)
  const part = known && canFetchParts(known.details) ? item?.quality.part : undefined
  const bytes =
    item && known ? estimateDownload(detailsOfPart(known.details, part), item.quality) : null
  return { message: reason, id, bytes, canAllow: !isMissing }
}
