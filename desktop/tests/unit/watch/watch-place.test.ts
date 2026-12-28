import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GrabmuxApi, HistoryList } from '@shared/api'
import type { Watched } from '@shared/ui/watch/watch-store'

type Item = HistoryList[number]
const saved = (id: number, change: Partial<Item> = {}): Item => ({
  ...{ id, videoId: `works_0000${id}`, title: `Talk ${id}`, quality: { kind: 'best' } },
  ...{ file: `C:/videos/${id}.mp4`, finishedAt: 1000 - id, durationSeconds: 3600, bytes: 10 },
  ...change,
})
const keepPlace = vi.fn(() => Promise.resolve(null))
let onDisk: Item[] = []
const nothing = () => () => undefined
globalThis.grabmux = {
  ...{ onDownloadEvent: nothing, onQueueChange: nothing, keepPlace },
  getHistory: () => Promise.resolve(onDisk),
  getFailed: () => Promise.resolve([]),
  getRemembered: () => Promise.resolve([]),
  getCollections: () => Promise.resolve([]),
} as Partial<GrabmuxApi> as GrabmuxApi
const { useAppStore } = await import('@shared/ui/app/app-store')
const { useHistoryStore } = await import('@shared/ui/saved/history-store')
const { WHOLE_HISTORY } = await import('@shared/ui/saved/history-view')
const { hearNews, plugSound, useListenStore } = await import('@shared/ui/listen/listen-store')
const { forgetPlace, placeOf } = await import('@shared/ui/saved/place-store')
const { useWatchStore } = await import('@shared/ui/watch/watch-store')

const output = {
  ...{ open: vi.fn(), arrange: vi.fn(), show: vi.fn(), play: vi.fn(), pause: vi.fn() },
  ...{ seek: vi.fn(), setSpeed: vi.fn(), setSleep: vi.fn(), close: vi.fn() },
}
plugSound(output)

const watch = () => useWatchStore.getState()
const has = (...items: Item[]) => {
  onDisk = items
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, problem: null })
}
const part = () => (watch().list![watch().at] as Watched).index
const begins = () => watch().goTo?.seconds ?? 0
/** Opens it, lets the player reach this second, and leaves the page. */
const watchTo = (item: Item, seconds: number, all = 3600) => {
  watch().open(item)
  if (watch().goTo) watch().tell(begins(), all)
  watch().tell(seconds, all)
  watch().close()
}

beforeEach(() => {
  has()
  useAppStore.setState({ page: 'home' })
  vi.clearAllMocks()
})

describe('where a video goes on', () => {
  it('is where a long one was stopped, and the page says so for a moment', () => {
    has(saved(1))
    watchTo(saved(1), 2412.4)
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 1, place: { index: 0, seconds: 2412 } })
    watch().open(saved(1))
    expect([begins(), watch().from]).toEqual([2412, 2412])
    watch().tell(2412.2, 3600)
    watch().tell(2420, 3600)
    expect(watch().from).toBe(2412)
    watch().tell(2428, 3600)
    expect(watch().from).toBeNull()
  })

  it('is the beginning for a short one, and near both ends', () => {
    has(saved(1, { durationSeconds: 599 }), saved(2), saved(3))
    watchTo(saved(1, { durationSeconds: 599 }), 300, 599)
    watchTo(saved(2), 20)
    watchTo(saved(3), 3580)
    expect(keepPlace).toHaveBeenCalledTimes(0)
    watchTo(saved(2), 700)
    watchTo(saved(2), 3595)
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 2, place: null })
    watch().open(saved(2))
    expect([begins(), watch().from]).toEqual([0, null])
  })

  it('comes from the history after a new start', () => {
    has(saved(1, { place: { index: 0, seconds: 900 } }))
    watch().open(onDisk[0]!)
    expect(begins()).toBe(900)
  })

  it('is written down while it plays, and when it pauses', () => {
    has(saved(1))
    watch().open(saved(1))
    ;[100, 105, 110, 114].forEach((seconds) => watch().tell(seconds, 3600))
    expect(keepPlace).toHaveBeenCalledTimes(1)
    watch().tell(115, 3600)
    expect(keepPlace).toHaveBeenCalledTimes(2)
    watch().tell(117, 3600)
    watch().change({ isPaused: true })
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 1, place: { index: 0, seconds: 117 } })
  })

  it('is not lost to a player that begins at zero', () => {
    has(saved(1, { place: { index: 0, seconds: 900 } }))
    watch().open(onDisk[0]!)
    watch().tell(0, 3600)
    watch().close()
    expect(keepPlace).not.toHaveBeenCalled()
  })

  it('is the wanted second for a time in the text', () => {
    has(saved(1, { place: { index: 0, seconds: 900 } }))
    watch().open(onDisk[0]!, 60)
    expect([begins(), watch().from]).toEqual([60, null])
  })

  it('is the right part of a split video, and its first part from the beginning', () => {
    const files = [1, 2, 3].map((part) => ({ title: `Part ${part}`, file: `C:/v/${part}.mp4` }))
    const item = saved(1, { files, place: { index: 2, seconds: 50 } } as Partial<Item>)
    has(item)
    watch().open(item)
    expect([part(), begins()]).toEqual([2, 50])
    watch().startOver()
    expect([part(), begins(), watch().from]).toEqual([0, 0, null])
  })

  it('is one place for watching and for listening', () => {
    has(saved(1))
    watch().open(saved(1))
    watch().tell(700, 3600)
    useListenStore.getState().open(saved(1))
    expect(output.open.mock.lastCall?.[2]).toBe(700)
    const { list } = useListenStore.getState()
    hearNews({ key: list![0]!.key, seconds: 1300, all: 3600, isPaused: false })
    useListenStore.getState().close()
    watch().open(saved(1))
    expect(begins()).toBe(1300)
  })

  it('can be forgotten, and goes with the entry', () => {
    has(saved(1), saved(2))
    watchTo(saved(1), 700)
    forgetPlace(saved(1))
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 1, place: null })
    expect(placeOf(saved(1))).toBeNull()
    watchTo(saved(2), 800)
    has(saved(1))
    has(saved(1), saved(2))
    expect(placeOf(saved(2))).toBeNull()
  })
})
