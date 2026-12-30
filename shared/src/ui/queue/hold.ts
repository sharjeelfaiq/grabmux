import type { QueueState } from '@shared/api'
import { sizeText } from '@shared/ui/video/size-text'

/** What the page Queue says while downloads wait for a connection that costs no data. */
export function holdTexts({ hold, items }: QueueState) {
  const item = hold && items.find(({ id }) => id === hold.id)
  if (!item) return null
  return {
    id: item.id,
    message: `${hold.message} The downloads go on by themselves when it is there.`,
    video: item.title,
    size: sizeText(hold.bytes),
    canAllow: hold.canAllow,
  }
}
export const ALLOW_DATA = 'Download this one now'
