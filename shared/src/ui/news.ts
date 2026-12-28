import { useAppStore } from '@shared/ui/app/app-store'
import { useAppUpdateStore } from '@shared/ui/app/app-update-store'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useOutageStore } from '@shared/ui/problems/outage-store'

const STORES = [useOutageStore, useAppUpdateStore, useAppStore, useGuideStore]

function newsThere(): boolean[] {
  const { news } = useOutageStore.getState()
  const { status, isPutOff } = useAppUpdateStore.getState()
  const { settings } = useAppStore.getState()
  return [
    news !== null && !news.isClosed,
    Boolean(status?.update) && !isPutOff,
    settings?.noticeRead === false,
    useGuideStore.getState().news.length > 0,
  ]
}

/** Which news stand above the videos. It changes only when some of them come or go. */
export const newsNow = (): string => JSON.stringify(newsThere())
export const isWithoutNews = (): boolean => !newsThere().includes(true)

/** Calls back whenever the news may have changed. Answers how to end it. */
export function onNews(look: () => void): () => void {
  const ends = STORES.map((store) => store.subscribe(look))
  return () => ends.forEach((end) => end())
}
