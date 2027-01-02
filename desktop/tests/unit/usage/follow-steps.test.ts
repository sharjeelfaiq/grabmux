import { beforeAll, beforeEach, expect, it } from 'vitest'
import type { GrabmuxApi } from '@shared/api'
import type { SavedVideo } from '@shared/ui/saved/history-view'
import { FAVOURITES } from '@shared/messages/collections'
import { statusId } from '@shared/facts/statuses/status'
import type { Step } from '@shared/facts/usage/steps'

const noted: string[] = []
/** Whatever else the stores ask for is not there, as without a backend. */
const answers: Record<string, unknown> = {
  noteUsage: (step: Step) => {
    noted.push('value' in step ? `${step.step} ${step.value}` : step.step)
    return Promise.resolve(null)
  },
  getUsage: () => Promise.resolve({ isOn: true, asks: false, sent: [] }),
}
globalThis.grabmux = new Proxy(answers, {
  get: (known, name: string) => known[name] ?? (() => new Promise(() => undefined)),
}) as unknown as GrabmuxApi

const load = async () => ({
  ...(await import('@shared/ui/usage/follow-steps')),
  ...(await import('@shared/ui/app/app-store')),
  ...(await import('@shared/ui/downloads/download-store')),
  ...(await import('@shared/ui/queue/queue-store')),
  ...(await import('@shared/ui/saved/history-store')),
  ...(await import('@shared/ui/listen/listen-store')),
  ...(await import('@shared/ui/search/search-store')),
  ...(await import('@shared/ui/video/video-store')),
  ...(await import('@shared/ui/watch/watch-store')),
})
let ui: Awaited<ReturnType<typeof load>>
beforeAll(async () => {
  ui = await load()
  ui.followSteps()
  // The panel of a phone and the whole app watch together, and each step is told once.
  ui.followSteps()
  await new Promise((resolve) => setTimeout(resolve, 20))
  expect(noted).toEqual(['opened'])
})
beforeEach(() => void noted.splice(0))

/** Only what a step looks at is there. */
const set = (store: { setState: (state: never) => void }, state: object) =>
  store.setState(state as never)
const saved = (id: number, videoId = `works_${10000 + id}`, more: object = {}) =>
  ({
    id,
    videoId,
    title: 'Kites',
    quality: { kind: 'best' },
    file: `C:\\${id}.mp4`,
    ...more,
  }) as unknown as SavedVideo

it('knows a pasted link, one from the search, and the choices', () => {
  set(ui.useVideoStore, { pasted: 'https://youtu.be/works_10000' })
  set(ui.useVideoStore, { state: { status: 'loading' } })
  set(ui.useVideoStore, { state: { status: 'ready' } })
  set(ui.useSearchStore, { words: 'kites', opened: 'https://youtu.be/works_10001' })
  // On the way back, the words stand there.
  set(ui.useSearchStore, { opened: 'kites' })
  expect(noted).toEqual(['link paste', 'choices', 'link search'])
})

it.each([
  [{ status: 'finished' }, ['ended saved']],
  [{ status: 'failed', failure: { kind: 'region' } }, ['ended site']],
  [{ status: 'failed', failure: { kind: 'disk-full' } }, ['ended device']],
  [{ status: 'failed', failure: { kind: 'extraction' } }, ['ended grabmux']],
  [{ status: 'idle', note: 'Stopped' }, ['ended stopped']],
  [{ status: 'idle' }, []],
])('knows how a download ended: %j', (end, steps) => {
  set(ui.useDownloadStore, { download: { status: 'starting' } })
  set(ui.useDownloadStore, { download: { status: 'running', jobId: 'a' } })
  set(ui.useDownloadStore, { download: end })
  expect(noted).toEqual(steps)
})

it('says nothing about a stream that began by itself', () => {
  set(ui.useDownloadStore, { download: { status: 'idle' } })
  set(ui.useDownloadStore, { download: { status: 'running', jobId: 'b' } })
  set(ui.useDownloadStore, { download: { status: 'finished' } })
  expect(noted).toEqual([])
})

it('tells only the ends of what the person put into the queue one by one', () => {
  const running = (id: number, more: object = {}) => ({
    id,
    state: 'running',
    groupId: null,
    ...more,
  })
  const queue = (...items: object[]) => set(ui.useQueueStore, { queue: { items } })
  // This one was there before.
  queue(running(1))
  const others = [running(3, { groupId: 7 }), running(4, { isByItself: true })]
  queue(running(1), running(2), ...others, running(5), running(6))
  const done = (id: number) => ({ id, state: 'done', groupId: null })
  queue(done(1), done(2), done(3), done(4), { ...done(5), state: 'failed', failure: 'region' })
  expect(noted).toEqual(['ended saved', 'ended site', 'ended stopped'])
})

it('knows what happens after saving, but nothing about a status of WhatsApp', () => {
  const status = statusId('IMG_1.mp4')
  const shown = (item: SavedVideo) => [{ kind: 'video', key: '1', item, index: 0 }]
  const items = [saved(1), saved(2), saved(3, status)]
  set(ui.useHistoryStore, { items })
  for (const item of [items[2]!, items[0]!]) {
    set(ui.useWatchStore, { list: null })
    set(ui.useWatchStore, { list: shown(item), at: 0 })
    set(ui.useListenStore, { list: null })
    set(ui.useListenStore, { list: shown(item), at: 0 })
    ui.noteShared([item.file])
  }
  expect(noted).toEqual(['used watched', 'used listened', 'used shared'])
  noted.splice(0)
  ui.noteShared(['C:\\log.txt'])
  const marked = { collections: [FAVOURITES.id] }
  set(ui.useHistoryStore, { items: [items[0], items[1], saved(3, status, marked)] })
  expect(noted).toEqual([])
  set(ui.useHistoryStore, { items: [saved(1, undefined, marked), items[1]] })
  expect(noted).toEqual(['used favourite'])
})

it('knows the pages that have no request of their own', () => {
  for (const page of ['sites', 'home', 'functions', 'settings']) set(ui.useAppStore, { page })
  expect(noted).toEqual(['function sites', 'function help'])
})
