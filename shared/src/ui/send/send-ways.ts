import type { HistoryList } from '@shared/api'
import { isStatus } from '@shared/facts/statuses/status'
import type { MenuStep } from '@shared/ui/common/menu-groups'
import { useCopyStore } from '@shared/ui/saved/copy-store'
import { useSendStore } from './send-store'
import { sendName } from './send-view'

/** The line that leads to every way of giving a saved file or its link to somebody. */
export const SEND = 'Send'

export type SendWay = MenuStep['lines'][number]

export const toOtherDevice = (ids: readonly number[]): SendWay => ({
  name: sendName(),
  run: () => useSendStore.getState().show(ids),
})

/** What works for this one, after the ways that only this device has. A status has no address, and a file can be gone. */
export function sendWays(item: HistoryList[number], own: readonly SendWay[] = []): SendWay[] {
  const { id, videoId, bytes } = item
  return [
    ...own,
    ...(bytes === null ? [] : [toOtherDevice([id])]),
    ...(isStatus(videoId)
      ? []
      : [{ name: 'Copy link', run: () => void useCopyStore.getState().copyLink(item) }]),
  ]
}

/** Without it, the only way stands in the menu itself, so that nobody opens a page with a single line. */
export const sendStep = (ways: readonly SendWay[]): MenuStep | null =>
  ways.length > 1 ? { name: SEND, group: 'Open and share', lines: ways } : null
