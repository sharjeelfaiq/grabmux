import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { GrabmuxApi, HistoryList } from '@shared/api'

type Item = HistoryList[number]
const video = (id: number, change: Partial<Item> = {}): Item => ({
  ...{ id, videoId: `kites_${id}`, title: `Kites ${id}`, quality: { kind: 'best' } },
  ...{ file: `C:/kites/${id}.mp4`, finishedAt: 5000 - id, durationSeconds: 1200, bytes: 9 },
  ...change,
})
const many = (count: number) => Array.from({ length: count }, (_, index) => video(index + 1))

let onDisk: Item[] = []
const none = () => Promise.resolve([])
const silent = () => () => undefined
const keepPlace = vi.fn(() => Promise.resolve(null))
globalThis.grabmux = {
  ...{ onDownloadEvent: silent, onQueueChange: silent, keepPlace },
  ...{ getFailed: none, getRemembered: none, getCollections: none },
  getHistory: () => Promise.resolve(onDisk),
} as Partial<GrabmuxApi> as GrabmuxApi
const { useAppStore } = await import('@shared/ui/app/app-store')
const { useHistoryStore } = await import('@shared/ui/saved/history-store')
const { WHOLE_HISTORY } = await import('@shared/ui/saved/history-view')
const { useWatchStore } = await import('@shared/ui/watch/watch-store')

const has = (items: Item[]) => {
  onDisk = items
  useHistoryStore.setState({ items, view: WHOLE_HISTORY, filter: 'all', problem: null })
}
const watch = () => useWatchStore.getState()
const now = () => watch().list![watch().at]!.title
const titles = () => watch().list!.map(({ title }) => title)
const next = () => watch().show(watch().at + 1)
const back = () => watch().show(watch().at - 1)
/** Lets each video end until nothing comes any more. */
const seen = () => {
  const all = [now()]
  for (;;) {
    watch().end()
    if (watch().isPaused) return all
    all.push(now())
  }
}
const open = (at: number) => {
  watch().open(onDisk[at]!)
  watch().change({ after: 'shuffle' })
}

beforeEach(() => {
  useAppStore.setState({ page: 'home' })
  watch().change({ after: 'repeat' })
})
afterEach(() => vi.restoreAllMocks())

it('ends after the only video', () => {
  has(many(1))
  open(0)
  expect(seen()).toEqual(['Kites 1'])
})

it('goes from either of two videos to the other one, and back', () => {
  has(many(2))
  open(1)
  next()
  expect(now()).toBe('Kites 1')
  next()
  expect(now()).toBe('Kites 1')
  back()
  expect(now()).toBe('Kites 2')
})

it('shows each video of a long list once, by chance', () => {
  has(many(60))
  open(20)
  const all = seen()
  expect(all[0]).toBe('Kites 21')
  expect(all.toSorted()).toEqual(onDisk.map(({ title }) => title).toSorted())
  // One chance in more than 10 to the power of 80 to be in order.
  const rest = onDisk.map(({ title }) => title).filter((title) => title !== 'Kites 21')
  expect(all.slice(1)).not.toEqual(rest)
})

it('can have any of the others as the next one', () => {
  has(many(3))
  open(0)
  const afterwards = [0, 0.99].map((chance) => {
    vi.spyOn(Math, 'random').mockReturnValue(chance)
    watch().change({ after: 'next' })
    watch().change({ after: 'shuffle' })
    return titles()[1]
  })
  expect(afterwards).toEqual(['Kites 3', 'Kites 2'])
})

it('goes back the same way', () => {
  has(many(10))
  open(4)
  const way = [now()]
  for (let i = 0; i < 4; i++) {
    next()
    way.push(now())
  }
  const wayBack = [now()]
  for (let i = 0; i < 4; i++) {
    back()
    wayBack.push(now())
  }
  expect(wayBack).toEqual(way.toReversed())
  back()
  expect(now()).toBe('Kites 5')
})

it('stays in the filter, the collection and the search that are open', () => {
  const inIt = { collections: [5] }
  has([video(1, inIt), video(2), video(3, inIt), video(4, { ...inIt, file: 'C:/kites/4.jpg' })])
  useHistoryStore.getState().changeView({ collection: 5 })
  open(0)
  expect(titles().toSorted()).toEqual(['Kites 1', 'Kites 3', 'Kites 4'])
  useHistoryStore.setState({ filter: 'video' })
  open(0)
  expect(titles().toSorted()).toEqual(['Kites 1', 'Kites 3'])
  useHistoryStore.setState({ filter: 'all', view: { ...WHOLE_HISTORY, words: 'kites 2' } })
  open(1)
  expect(titles()).toEqual(['Kites 2'])
})

it('passes over what is gone, also when it is missed only then', async () => {
  has([video(1), video(2, { bytes: null }), video(3), video(4)])
  open(0)
  expect(titles().toSorted()).toEqual(['Kites 1', 'Kites 3', 'Kites 4'])
  next()
  const [first, gone, last] = titles()
  onDisk = onDisk.filter(({ title }) => title !== gone)
  await watch().fail()
  expect(titles()).toEqual([first, last])
  expect(now()).toBe(last)
  expect(watch().note).toBe(`Left out, because it was moved or deleted: ${gone}`)
  // It does not come back with the order of the page.
  watch().change({ after: 'next' })
  expect(titles()).toEqual(['Kites 1', 'Kites 3', 'Kites 4'].filter((title) => title !== gone))
})

it('has the photos between the videos, which stay until the user goes on', () => {
  has([video(1), video(2, { file: 'C:/kites/2.jpg' })])
  open(0)
  watch().end()
  expect(watch().list![watch().at]).toMatchObject({ kind: 'photo', title: 'Kites 2' })
  back()
  expect(now()).toBe('Kites 1')
})

it('goes on with the others when the list changes meanwhile', () => {
  has(many(6))
  open(2)
  next()
  const before = titles()
  const here = now()
  const deleted = before[4]!
  useHistoryStore.setState({ items: onDisk.filter(({ title }) => title !== deleted) })
  expect(titles()).toEqual(before.filter((title) => title !== deleted))
  expect(now()).toBe(here)
  // The one that is watched is deleted, so the next one comes.
  useHistoryStore.setState({
    items: onDisk.filter(({ title }) => title !== deleted && title !== here),
  })
  expect(now()).toBe(before[2])
})

it('keeps the parts of a split video together and in their order', () => {
  const files = ['One', 'Two', 'Three'].map((title) => ({ title, file: `${title}.mp4`, bytes: 1 }))
  has([video(1), video(2), video(3, { files }), video(4)])
  watch().open(onDisk[2]!, 0, 1)
  watch().change({ after: 'shuffle' })
  expect(titles().slice(0, 3)).toEqual(['One', 'Two', 'Three'])
  expect(now()).toBe('Two')
  watch().startOver()
  expect(now()).toBe('One')
  open(0)
  const at = titles().indexOf('One')
  expect(titles().slice(at, at + 3)).toEqual(['One', 'Two', 'Three'])
})

it('leaves the open video alone when it is switched on and off', () => {
  has(many(5))
  watch().open(onDisk[3]!)
  watch().tell(30, 60)
  watch().change({ isPaused: true })
  for (const after of ['shuffle', 'repeat', 'shuffle', 'stop', 'next'] as const) {
    watch().change({ after })
    expect([now(), watch().isPaused, watch().goTo]).toEqual(['Kites 4', true, null])
  }
  expect(titles()).toEqual(['Kites 1', 'Kites 2', 'Kites 3', 'Kites 4', 'Kites 5'])
})

it('stays chosen until it is changed, and begins with the video that is pressed', () => {
  has(many(30))
  open(3)
  watch().close()
  watch().open(onDisk[9]!)
  expect([watch().after, watch().at, now()]).toEqual(['shuffle', 0, 'Kites 10'])
  watch().close()
  watch().change({ after: 'next' })
  watch().open(onDisk[9]!)
  expect([watch().after, watch().at, now()]).toEqual(['next', 9, 'Kites 10'])
})

it('goes on in a long video where it was stopped', () => {
  has([video(101), video(102, { place: { index: 0, seconds: 300 } })])
  open(0)
  next()
  expect([now(), watch().goTo, watch().from]).toEqual(['Kites 102', { seconds: 300 }, 300])
})

it('leaves photos alone in their order, because a photo has no options to change it', () => {
  has(Array.from({ length: 30 }, (_, at) => video(at + 1, { file: `C:/kites/${at + 1}.jpg` })))
  watch().change({ after: 'shuffle' })
  watch().open(onDisk[9]!)
  expect(titles()).toEqual(onDisk.map(({ title }) => title))
  expect(now()).toBe('Kites 10')
})

it('keeps the place of a long video that is loaded again in another order', () => {
  has(many(5))
  watch().open(onDisk[3]!)
  watch().tell(700, 1200)
  watch().change({ after: 'shuffle' })
  watch().change({ goTo: { seconds: 700 } })
  keepPlace.mockClear()
  // Its new player begins at zero, and goes there a moment later.
  watch().tell(0, 1200)
  watch().close()
  expect(keepPlace).not.toHaveBeenCalled()
  watch().open(onDisk[3]!)
  expect(watch().goTo).toEqual({ seconds: 700 })
})
