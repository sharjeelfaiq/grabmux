import { STATUS_GONE } from '@shared/facts/statuses/status'
import { dateInSentence } from '@shared/ui/common/date-text'
import { isFromHistory, useWatchStore, type Shown } from '@shared/ui/watch/watch-store'
import type { StatusFile } from '../../../modules/grabmux-engine'
import { isVideo, useStatusStore, wantedStatuses } from './status-store'

/** Such as "Video, today at 18:04". Grabmux does not know who posted it. */
export const statusName = (status: StatusFile): string =>
  `${isVideo(status) ? 'Video' : 'Photo'}, ${dateInSentence(status.changedAt)}`

/** A photo that is not saved has none. */
export const hasOptions = (one: Shown): boolean => isFromHistory(one) || one.kind === 'video'

const toShow = (status: StatusFile): Shown => ({
  key: status.uri,
  kind: isVideo(status) ? 'video' : 'photo',
  title: statusName(status),
  file: status.uri,
})

/** Shows a status on the whole screen, among those that the filter lets through. Nothing is copied. */
export function openStatus({ uri }: StatusFile): void {
  const list = wantedStatuses(useStatusStore.getState()).map(toShow)
  useWatchStore.getState().openOthers(list, uri, whyNot)
}

async function whyNot({ key, kind }: Shown): Promise<string | null> {
  const { read } = useStatusStore.getState()
  await read()
  const { found } = useStatusStore.getState()
  // One that is gone has left the list with this reading, and the user was told.
  if (found?.state !== 'found' || !found.items.some(({ uri }) => uri === key)) return null
  return `This phone cannot ${kind === 'video' ? 'play this video' : 'show this photo'}. You can still save it.`
}

// WhatsApp can remove one while it is open.
useStatusStore.subscribe(({ found }, before) => {
  // A folder that could not be read once says nothing about what is in it.
  if (!found || found === before.found || found.state === 'failed') return
  const isOpen = () => useWatchStore.getState().list?.some((one) => !isFromHistory(one)) === true
  if (!isOpen()) return
  // The page of statuses explains it and asks again.
  if (found.state !== 'found' && found.state !== 'missing') return useWatchStore.getState().close()
  const there = new Set(found.state === 'found' ? found.items.map(({ uri }) => uri) : [])
  useWatchStore.getState().forget((one) => !isFromHistory(one) && !there.has(one.key), STATUS_GONE)
  // It was the last one, so the page of statuses is back and says it.
  if (!isOpen()) useStatusStore.setState({ note: STATUS_GONE })
})
