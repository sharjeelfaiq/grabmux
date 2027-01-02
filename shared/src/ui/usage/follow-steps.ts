import type { QueueState } from '@shared/api'
import { causeOf } from '@shared/facts/problems/health'
import { isStatus } from '@shared/facts/statuses/status'
import type { NamedFunction } from '@shared/facts/usage/functions'
import { opens } from '@shared/facts/usage/steps'
import { FAVOURITES } from '@shared/messages/collections'
import { useAppStore, type Page } from '@shared/ui/app/app-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useListenStore } from '@shared/ui/listen/listen-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { useSearchStore } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { isFromHistory, useWatchStore } from '@shared/ui/watch/watch-store'
import { noteUse, useUsageStore } from './usage-store'

type Item = QueueState['items'][number]

const PAGES: Partial<Record<Page, NamedFunction>> = {
  ...{ functions: 'help', about: 'help', sites: 'sites', apps: 'appsPage' },
}

/** The links that come in. The way from another app is told where that link is taken. */
const followLinks = () => [
  useVideoStore.subscribe(({ pasted, state }, before) => {
    if (pasted && pasted !== before.pasted) noteUse({ step: 'link', value: 'paste' })
    if (state.status === 'ready' && before.state.status === 'loading') noteUse({ step: 'choices' })
  }),
  useSearchStore.subscribe(({ opened, words }, before) => {
    // On the way back to the results, the words stand there for a moment.
    if (opened && opened !== before.opened && opened !== words) {
      noteUse({ step: 'link', value: 'search' })
    }
  }),
]

/** How a download ended that the person started alone. Planned streams start by themselves. */
function followDownload(): () => void {
  let pressed: string | null = null
  return useDownloadStore.subscribe(({ download }, { download: before }) => {
    if (download.status === 'running' && before.status === 'starting') pressed = download.jobId
    if (before.status !== 'running' || before.jobId !== pressed) return
    if (download.status === 'finished') noteUse({ step: 'ended', value: 'saved' })
    if (download.status === 'failed') {
      noteUse({ step: 'ended', value: causeOf(download.failure.kind) })
    }
    // Without a note it only waits in the queue for another connection.
    if (download.status === 'idle' && download.note) noteUse({ step: 'ended', value: 'stopped' })
  })
}

/**
 * How the videos of the queue ended, as far as the person put them there in this start. The single videos of a list are
 * left out, and so is what a followed list, the terminal or an AI app wants.
 */
function followQueue(): () => void {
  let known: ReadonlySet<number> | null = null
  const isOwn = ({ id, groupId, isByItself }: Item) =>
    groupId === null && !isByItself && known?.has(id) === false
  return useQueueStore.subscribe(({ queue }, { queue: before }) => {
    if (!queue || queue === before) return
    known ??= new Set(queue.items.map(({ id }) => id))
    for (const item of (before?.items ?? []).filter(isOwn)) {
      if (item.state !== 'running') continue
      const now = queue.items.find(({ id }) => id === item.id)
      if (!now) noteUse({ step: 'ended', value: 'stopped' })
      else if (now.state === 'done') noteUse({ step: 'ended', value: 'saved' })
      else if (now.state === 'failed' && now.failure) {
        noteUse({ step: 'ended', value: causeOf(now.failure) })
      }
    }
  })
}

/** What happens after saving. Nothing is told about a status of WhatsApp, also when it was saved. */
const followSaved = () => [
  useWatchStore.subscribe(({ list, at, after }, before) => {
    const one = list && !before.list ? list[at] : undefined
    if (one?.kind === 'video' && isFromHistory(one) && !isStatus(one.item.videoId)) {
      noteUse({ step: 'used', value: 'watched' })
    }
    if (after === 'shuffle' && before.after !== after) noteUse(opens('shuffle'))
  }),
  useListenStore.subscribe(({ list, at, isMixed }, before) => {
    const one = list && !before.list ? list[at] : undefined
    if (one && !isStatus(one.item.videoId)) noteUse({ step: 'used', value: 'listened' })
    if (isMixed && !before.isMixed) noteUse(opens('shuffle'))
  }),
  useHistoryStore.subscribe(({ items, view }, before) => {
    if (view.order === 'oldest' && before.view.order !== 'oldest') noteUse(opens('oldestFirst'))
    if (!items || !before.items || items === before.items) return
    if (items.length > before.items.length) void useUsageStore.getState().load()
    const isMarked = ({ collections }: (typeof items)[number]) =>
      collections?.includes(FAVOURITES.id) === true
    const unmarked = new Set(before.items.filter((one) => !isMarked(one)).map(({ id }) => id))
    const isNew = items.some(
      (one) => isMarked(one) && unmarked.has(one.id) && !isStatus(one.videoId),
    )
    if (isNew) noteUse({ step: 'used', value: 'favourite' })
  }),
]

/** Files that were handed to another app. Only videos of a site count, and no status of WhatsApp. */
export function noteShared(files: readonly string[]): void {
  // Without a key there is nothing to tell.
  if (!useUsageStore.getState().usage) return
  const items = useHistoryStore.getState().items ?? []
  const isVideo = (file: string) => {
    const item = items.find((one) => one.file === file || one.files?.some((f) => f.file === file))
    return item !== undefined && !isStatus(item.videoId)
  }
  if (files.every(isVideo)) noteUse({ step: 'used', value: 'shared' })
}

/** The panel for a shared link and the whole app of a phone can be there together, and each step is told once. */
let followers = 0
let ends: (() => void)[] = []

async function begin(): Promise<void> {
  noteUse({ step: 'opened' })
  await useUsageStore.getState().load()
  // Without a key there is nothing to watch.
  if (followers === 0 || ends.length > 0 || !useUsageStore.getState().usage) return
  ends = [
    ...followLinks(),
    followDownload(),
    followQueue(),
    ...followSaved(),
    useAppStore.subscribe(({ page }, before) => {
      const name = page !== before.page && PAGES[page]
      if (name) noteUse(opens(name))
    }),
  ]
}

/** Watches which way the person takes, and hands over only steps of the one list. Answers how to end it. */
export function followSteps(): () => void {
  followers++
  if (followers === 1) void begin()
  return () => {
    followers--
    if (followers === 0) ends.splice(0).forEach((end) => end())
  }
}
