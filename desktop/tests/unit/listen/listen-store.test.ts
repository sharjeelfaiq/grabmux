import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { GrabmuxApi, HistoryList } from '@shared/api'

type Item = HistoryList[number]
const saved = (id: number, change: Partial<Item> = {}): Item => ({
  ...{ id, videoId: `works_0000${id}`, title: `Sound ${id}`, quality: { kind: 'audio' } },
  ...{ file: `C:/sound/${id}.m4a`, finishedAt: 1000 - id, durationSeconds: 1200, bytes: 10 },
  ...change,
})
const video = (id: number, change: Partial<Item> = {}) =>
  saved(id, { quality: { kind: 'best' }, file: `C:/videos/${id}.mp4`, ...change })

const openFromHistory = vi.fn(() => Promise.resolve(null))
const keepPlace = vi.fn(() => Promise.resolve(null))
let onDisk: Item[] = []
const nothing = () => () => undefined
globalThis.grabmux = {
  ...{ onDownloadEvent: nothing, onQueueChange: nothing, openFromHistory, keepPlace },
  getHistory: () => Promise.resolve(onDisk),
  getFailed: () => Promise.resolve([]),
  getRemembered: () => Promise.resolve([]),
  getCollections: () => Promise.resolve([]),
} as Partial<GrabmuxApi> as GrabmuxApi
const { useHistoryStore } = await import('@shared/ui/saved/history-store')
const { WHOLE_HISTORY } = await import('@shared/ui/saved/history-view')
const { canListen, hearEnd, hearNews, hearProblem, plugSound, useListenStore } =
  await import('@shared/ui/listen/listen-store')
const { isHearing } = await import('@shared/ui/listen/listen-view')
const { useWatchStore } = await import('@shared/ui/watch/watch-store')

const output = {
  ...{ open: vi.fn(), arrange: vi.fn(), show: vi.fn(), play: vi.fn(), pause: vi.fn() },
  ...{ seek: vi.fn(), setSpeed: vi.fn(), setSleep: vi.fn(), close: vi.fn() },
}
plugSound(output)

const has = (...items: Item[]) => {
  onDisk = items
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, problem: null })
}
const listen = () => useListenStore.getState()
const titles = () => listen().list?.map(({ title }) => title)
const now = () => listen().list?.[listen().at]?.title
/** What the player says of the one with this place in the list. */
const news = (at: number, seconds: number, isPaused = false, all = 1200) =>
  hearNews({ key: listen().list![at]!.key, seconds, all, isPaused })
/** Where the player was told to begin. */
const beginning = () => output.open.mock.lastCall?.[2] as number

// The places of a test stay for the next one, as they do in the app, so each has its own numbers.
beforeEach(() => {
  listen().close()
  listen().mix(false)
  vi.clearAllMocks()
})

describe('what is heard', () => {
  it('is all sound in the order of the page, or one video alone', () => {
    has(saved(1), video(2), saved(3), saved(4, { file: 'C:/sound/4.m4a', bytes: null }))
    listen().open(saved(3))
    expect([titles(), now()]).toEqual([['Sound 1', 'Sound 3'], 'Sound 3'])
    listen().open(video(2))
    expect(titles()).toEqual(['Sound 2'])
  })

  it('stays in the collection that is open, also with videos', () => {
    has(saved(1, { collections: [5] }), video(2, { collections: [5] }), saved(3))
    useHistoryStore.getState().changeView({ collection: 5 })
    listen().open(video(2, { collections: [5] }))
    expect(titles()).toEqual(['Sound 1', 'Sound 2'])
  })

  it('cannot be a picture or a file that is gone', () => {
    expect(canListen(saved(1))).toBe(true)
    expect(canListen(video(1))).toBe(true)
    expect(canListen(saved(1, { file: 'a.gif' }))).toBe(false)
    expect(canListen(saved(1, { bytes: null }))).toBe(false)
  })

  it('goes on around the one that plays when it is mixed', () => {
    has(saved(1), saved(2), saved(3))
    listen().open(saved(2))
    listen().mix(true)
    expect([titles()?.[0], listen().at]).toEqual(['Sound 2', 0])
    expect(titles()?.toSorted()).toEqual(['Sound 1', 'Sound 2', 'Sound 3'])
    listen().mix(false)
    expect([titles(), now()]).toEqual([['Sound 1', 'Sound 2', 'Sound 3'], 'Sound 2'])
    expect(output.arrange).toHaveBeenCalledTimes(2)
    expect(output.open).toHaveBeenCalledTimes(1)
  })
})

describe('the place in a long recording', () => {
  it('is remembered, and is where the next time begins', () => {
    has(saved(11), saved(12))
    listen().open(saved(11))
    news(0, 10)
    expect(keepPlace).not.toHaveBeenCalled()
    news(0, 100)
    news(0, 105)
    expect(keepPlace.mock.calls).toEqual([[{ id: 11, place: { index: 0, seconds: 100 } }]])
    news(0, 107, true)
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 11, place: { index: 0, seconds: 107 } })
    news(1, 0)
    listen().open(saved(11))
    expect(beginning()).toBe(107)
    // Heard to its end.
    news(0, 1190)
    expect(keepPlace).toHaveBeenLastCalledWith({ id: 11, place: null })
  })

  it('comes from the history after a restart, unless a time was pressed', () => {
    const item = saved(13, { place: { index: 0, seconds: 300 } })
    has(item)
    listen().open(item)
    expect(beginning()).toBe(300)
    listen().open(item, 20)
    expect(beginning()).toBe(20)
  })

  it('names the file of a recording that was split', () => {
    const files = ['One', 'Two'].map((title, i) => ({ title, file: `C:/s/${i}.mp3`, bytes: 1 }))
    const item = saved(14, { files, place: { index: 1, seconds: 40 } })
    has(item)
    listen().open(item)
    expect([now(), beginning()]).toEqual(['Two', 40])
    listen().open(item, undefined, 0)
    expect([now(), beginning()]).toEqual(['One', 0])
  })

  it('is not kept of a short one', () => {
    has(saved(15, { durationSeconds: 200 }))
    listen().open(saved(15, { durationSeconds: 200 }))
    news(0, 100, true, 200)
    expect(keepPlace).not.toHaveBeenCalled()
  })
})

describe('what stops it', () => {
  it('is a file that is gone, which is left out with a reason', async () => {
    has(saved(21), saved(22), saved(23))
    listen().open(saved(21))
    news(1, 0)
    onDisk = [saved(21), saved(22, { bytes: null }), saved(23)]
    await hearProblem(listen().list![1]!.key)
    expect([titles(), now()]).toEqual([['Sound 21', 'Sound 23'], 'Sound 23'])
    expect(listen().note).toMatch(/^Left out, because .*: Sound 22$/)
    expect(openFromHistory).not.toHaveBeenCalled()
  })

  it('hands the one that was pressed to another app, which may know its format', async () => {
    has(saved(24), saved(25))
    listen().open(saved(24))
    await hearProblem(listen().list![0]!.key)
    expect(listen().list).toBeNull()
    expect(openFromHistory).toHaveBeenCalledWith(expect.objectContaining({ id: 24 }))
  })

  it('is a video that is watched', () => {
    has(saved(26), video(27))
    listen().open(saved(26))
    news(0, 1)
    useWatchStore.getState().open(video(27))
    expect(output.pause).toHaveBeenCalled()
    useWatchStore.getState().close()
  })

  it('is the sleep timer, which stays when another one is opened', () => {
    has(saved(28), saved(29))
    listen().open(saved(28))
    listen().setSleep(30)
    listen().open(saved(29))
    expect([listen().sleep, output.setSleep.mock.calls]).toEqual([30, [[30]]])
    hearNews({ key: listen().list![1]!.key, seconds: 5, all: 9, isPaused: true, isAsleep: true })
    expect([listen().sleep, listen().isPaused, isHearing()]).toEqual([null, true, false])
  })

  it('is Android, some time after a pause', () => {
    has(saved(30))
    listen().open(saved(30))
    news(0, 100)
    expect(isHearing()).toBe(true)
    hearEnd()
    expect([listen().list, isHearing()]).toEqual([null, false])
  })
})

it('does not go beyond the end or before the beginning', () => {
  has(saved(41))
  listen().open(saved(41))
  news(0, 5)
  listen().step(-15)
  expect(output.seek).toHaveBeenLastCalledWith(0)
  news(0, 1195)
  listen().step(15)
  expect(output.seek).toHaveBeenLastCalledWith(1200)
})
