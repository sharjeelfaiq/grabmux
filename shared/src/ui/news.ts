import { useAppStore } from '@shared/ui/app/app-store'
import { useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { useOutageStore } from '@shared/ui/problems/outage-store'

const STORES = [useOutageStore, useAppUpdateStore, useAppStore]

/** Which news stand above the videos. It changes only when some of them come or go. */
export function newsNow(): string {
  const { news } = useOutageStore.getState()
  const { status, isPutOff } = useAppUpdateStore.getState()
  const { settings } = useAppStore.getState()
  return JSON.stringify([
    news !== null && !news.isClosed,
    Boolean(status?.update) && !isPutOff,
    settings?.noticeRead === false,
  ])
}

/** Calls back whenever the news may have changed. Answers how to end it. */
export function onNews(look: () => void): () => void {
  const ends = STORES.map((store) => store.subscribe(look))
  return () => ends.forEach((end) => end())
}
