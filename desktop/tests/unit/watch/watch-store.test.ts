import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GrabmuxApi, HistoryList } from '@shared/api'
import type { Watched } from '@shared/ui/watch/watch-store'

type Item = HistoryList[number]
const saved = (id: number, change: Partial<Item> = {}): Item => ({
  id,
  videoId: `works_0000${id}`,
  title: `Video ${id}`,
  quality: { kind: 'video', height: null, container: 'mp4' } as unknown as Item['quality'],
  file: `C:/videos/${id}.mp4`,
  finishedAt: 1000 - id,
  durationSeconds: 3,
  bytes: 10,
  ...change,
})
const sound = { kind: 'audio', format: 'm4a' } as unknown as Item['quality']

const openFromHistory = vi.fn(() => Promise.resolve(null))
let onDisk: Item[] = []
const nothing = () => () => undefined
globalThis.grabmux = {
  onDownloadEvent: nothing,
  onQueueChange: nothing,
  openFromHistory,
  getHistory: () => Promise.resolve(onDisk),
  getFailed: () => Promise.resolve([]),
  getRemembered: () => Promise.resolve([]),
  getCollections: () => Promise.resolve([]),
} as Partial<GrabmuxApi> as GrabmuxApi
const { useAppStore } = await import('@shared/ui/app/app-store')
const { useDownloadStore } = await import('@shared/ui/downloads/download-store')
const { useHistoryStore } = await import('@shared/ui/saved/history-store')
const { WHOLE_HISTORY } = await import('@shared/ui/saved/history-view')
const { onStarted } = await import('@shared/ui/home')
const { canWatch, useWatchStore } = await import('@shared/ui/watch/watch-store')
const { isWatching } = await import('@shared/ui/watch/watch-view')
const { isEdge } = await import('@shared/ui/watch/watch-ways')

const has = (...items: Item[]) => {
  onDisk = items
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, problem: null })
}
const watch = () => useWatchStore.getState()
const now = () => watch().list?.[watch().at]?.title

beforeEach(() => {
  openFromHistory.mockClear()
  useAppStore.setState({ page: 'home' })
})

describe('what can be watched', () => {
  it('stays in the collection that is open', () => {
    has(saved(1, { collections: [5] }), saved(2), saved(3, { collections: [4, 5] }))
    useHistoryStore.getState().changeView({ collection: 5 })
    watch().open(saved(3, { collections: [4, 5] }))
    expect(watch().list?.map(({ title }) => title)).toEqual(['Video 1', 'Video 3'])
  })

  it('leaves out sound, pictures and files that are gone', () => {
    expect(canWatch(saved(1))).toBe(true)
    expect(canWatch(saved(1, { quality: sound, file: 'a.m4a' }))).toBe(false)
    expect(canWatch(saved(1, { file: 'a.gif' }))).toBe(false)
    expect(canWatch(saved(1, { bytes: null }))).toBe(false)
    has(saved(1), saved(2, { quality: sound }), saved(3), saved(4, { bytes: null }))
    watch().open(saved(3))
    expect(watch().list?.map(({ title }) => title)).toEqual(['Video 1', 'Video 3'])
    expect(now()).toBe('Video 3')
    expect(useAppStore.getState().page).toBe('watch')
  })

  it('shows photos and videos mixed as in the open list, and a photo of its own filter', () => {
    has(saved(1), saved(2, { file: 'C:/photos/2.jpg' }), saved(3), saved(4, { quality: sound }))
    watch().open(onDisk[1]!)
    expect(watch().list?.map(({ title, kind }) => [title, kind])).toEqual([
      ['Video 1', 'video'],
      ['Video 2', 'photo'],
      ['Video 3', 'video'],
    ])
    expect(isWatching()).toBe(false)
    watch().show(2)
    expect(isWatching()).toBe(true)
    useHistoryStore.setState({ filter: 'photo' })
    watch().open(onDisk[1]!)
    expect(watch().list?.map(({ title }) => title)).toEqual(['Video 2'])
    useHistoryStore.setState({ filter: 'all' })
  })

  it('leaves out the text beside a saved picture', () => {
    const files = [
      { title: 'Preview picture', file: 'a.jpg', bytes: 5 },
      { title: 'Description', file: 'a.txt', bytes: 5 },
    ]
    const quality = { kind: 'files' } as unknown as Item['quality']
    has(saved(1, { file: 'a.jpg', files, quality }))
    watch().open(onDisk[0]!)
    expect(watch().list?.map(({ title }) => title)).toEqual(['Preview picture'])
  })

  it('has each part of a video that was split', () => {
    const files = [
      { title: 'Take-off', file: 'a.mp4', bytes: null },
      { title: 'Landing', file: 'b.mp4', bytes: 5 },
      { title: 'End', file: 'c.mp4', bytes: 5 },
    ]
    has(saved(1, { files }), saved(2))
    watch().open(onDisk[0]!)
    const parts = watch().list as Watched[]
    expect(parts.map(({ title, index }) => [title, index])).toEqual([
      ['Landing', 1],
      ['End', 2],
      ['Video 2', 0],
    ])
  })
})

describe('going on', () => {
  beforeEach(() => {
    has(saved(1), saved(2), saved(3))
    watch().open(onDisk[1]!)
  })

  it('stops at both ends of the list', () => {
    watch().show(3)
    watch().show(-1)
    expect(now()).toBe('Video 2')
    watch().show(2)
    expect([now(), watch().way]).toEqual(['Video 3', 'next'])
  })

  it('does after the end what the user has chosen', () => {
    watch().end()
    expect([now(), watch().isPaused]).toEqual(['Video 2', false])
    watch().change({ after: 'next' })
    watch().end()
    expect(now()).toBe('Video 3')
    // Nothing comes after the last one.
    watch().end()
    expect(watch().isPaused).toBe(true)
    watch().change({ after: 'stop', isPaused: false })
    watch().end()
    expect(watch().isPaused).toBe(true)
  })

  it('passes a broken one in the direction of the user, and says why', async () => {
    watch().show(2)
    watch().show(1)
    await watch().fail()
    expect(now()).toBe('Video 1')
    expect(watch().note).toBe('Left out, because it cannot be played here: Video 2')
    expect(openFromHistory).not.toHaveBeenCalled()
  })

  it('says of a photo that it cannot be shown', async () => {
    has(saved(1), saved(2, { file: 'C:/photos/2.png' }), saved(3))
    watch().open(onDisk[0]!)
    watch().show(1)
    await watch().fail()
    expect(watch().note).toBe('Left out, because it cannot be shown here: Video 2')
  })

  it('gives the one that the user has pressed to another app', async () => {
    await watch().fail()
    expect(openFromHistory).toHaveBeenCalledOnce()
    expect(watch().list).toBeNull()
    expect(useAppStore.getState().page).toBe('home')
  })

  it('goes on after a video was deleted, and ends with the last one', () => {
    has(saved(1), saved(3))
    expect(now()).toBe('Video 3')
    has(saved(1))
    expect(now()).toBe('Video 1')
    has()
    expect(watch().list).toBeNull()
    expect(useAppStore.getState().page).toBe('home')
  })

  it('ends on every way out of the page', () => {
    useAppStore.getState().openPage('settings')
    expect(watch().list).toBeNull()
  })

  it('is not interrupted by the queue', () => {
    const show = vi.fn()
    const end = onStarted(show)
    const run = (status: string) => useDownloadStore.setState({ download: { status } as never })
    run('running')
    expect(show).not.toHaveBeenCalled()
    watch().close()
    run('idle')
    run('running')
    expect(show).toHaveBeenCalledOnce()
    end()
    run('idle')
  })
})

it('knows the edges of the picture', () => {
  expect([10, 50, 95].map((x) => isEdge(x, 100))).toEqual([true, false, true])
})
