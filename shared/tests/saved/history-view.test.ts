import { expect, it } from 'vitest'
import type { FailedList, HistoryList } from '../../src/api'
import {
  canSearch,
  historyEntries,
  placesIn,
  WHOLE_HISTORY,
  type HistoryView,
} from '../../src/ui/saved/history-view'

const saved = (id: number, videoId: string, title: string, bytes: number | null) => ({
  ...{ id, videoId, title, bytes, finishedAt: id * 1000, durationSeconds: 60 },
  ...{ quality: { kind: 'best' as const }, file: `C:\\${title}.mp4` },
})
const items: HistoryList = [
  saved(4, 'tiktok:1', 'Red kites at dawn', 300),
  { ...saved(3, 'kites_00003', 'Kites, the song', 20), quality: { kind: 'audio' } },
  saved(2, 'kites_00002', 'Crème brûlée', null),
  { ...saved(1, 'status:1.jpg', 'Kites', 40), file: 'content://1#a.jpg' },
]
const failed: FailedList = [
  {
    ...{ id: 1, videoId: 'vimeo:1', title: 'Kites again', failedAt: 2500, log: null },
    ...{ quality: { kind: 'best' }, failure: 'private' },
  },
]
const titles = (view: Partial<HistoryView>, filter: 'all' | 'sound' | 'failed' = 'all') =>
  historyEntries(items, failed, filter, { ...WHOLE_HISTORY, ...view }).map(({ item }) => item.title)

it('finds titles by parts of words, in any order and without accents', () => {
  expect(titles({ words: ' KITE red ' })).toEqual(['Red kites at dawn'])
  expect(titles({ words: 'creme' })).toEqual(['Crème brûlée'])
  expect(titles({ words: 'nothing' })).toEqual([])
  expect(titles({ words: 'kites' }, 'sound')).toEqual(['Kites, the song'])
  expect(titles({ words: 'kites' }, 'failed')).toEqual(['Kites again'])
})

it('also finds a video with another name by its title on the site', () => {
  const [first, ...others] = items
  const renamed = [{ ...first!, title: 'Our trip', siteTitle: 'Red kites at dawn' }, ...others]
  const found = (words: string) =>
    historyEntries(renamed, [], 'all', { ...WHOLE_HISTORY, words }).map(({ item }) => item.title)
  expect(found('trip')).toEqual(['Our trip'])
  expect(found('dawn')).toEqual(['Our trip'])
})

it('shows one site, and offers only those that are there', () => {
  expect(placesIn([...items, ...failed]).map(({ label }) => label)).toEqual([
    'All sites',
    'YouTube',
    'TikTok',
    'Vimeo',
    'WhatsApp Status',
  ])
  expect(titles({ place: 'youtube' })).toEqual(['Kites, the song', 'Crème brûlée'])
  expect(titles({ place: 'status' })).toEqual(['Kites'])
  expect(placesIn(items.slice(1, 3))).toEqual([])
})

it('shows one collection, in which nothing is that was not saved', () => {
  const sorted = items.map((item) => ({ ...item, collections: item.id > 2 ? [7, 9] : [9] }))
  const inIt = (view: Partial<HistoryView>, filter: 'all' | 'failed' = 'all') =>
    historyEntries(sorted, failed, filter, { ...WHOLE_HISTORY, collection: 7, ...view }).map(
      ({ item }) => item.title,
    )
  expect(inIt({})).toEqual(['Red kites at dawn', 'Kites, the song'])
  expect(inIt({ words: 'song' })).toEqual(['Kites, the song'])
  expect(inIt({ words: 'brulee' })).toEqual([])
  expect(inIt({}, 'failed')).toEqual([])
  expect(inIt({ collection: 8 })).toEqual([])
})

it('begins with the oldest, in every filter, search and collection', () => {
  const newest = titles({})
  expect(newest.length).toBeGreaterThan(3)
  expect(titles({ order: 'oldest' })).toEqual(newest.toReversed())
  const both = (view: Partial<HistoryView>, filter: 'video' | 'failed' | 'all' = 'all') => {
    const [down, up] = (['newest', 'oldest'] as const).map((order) =>
      historyEntries(
        items.map((item) => ({ ...item, collections: item.id > 1 ? [7] : [] })),
        failed,
        filter,
        { ...WHOLE_HISTORY, ...view, order },
      ).map(({ key }) => key),
    )
    expect(down!.length).toBeGreaterThan(0)
    expect(up).toEqual(down!.toReversed())
  }
  both({ words: 'kites' })
  both({ collection: 7 })
  both({}, 'video')
  both({}, 'failed')
})

it('sorts by size, with what has none at the end', () => {
  expect(titles({ order: 'largest' })).toEqual([
    'Red kites at dawn',
    'Kites',
    'Kites, the song',
    'Kites again',
    'Crème brûlée',
  ])
  expect(titles({})[0]).toBe('Red kites at dawn')
})

it('offers a search for more than a few, and while one is going on', () => {
  expect(canSearch(8, WHOLE_HISTORY)).toBe(false)
  expect(canSearch(9, WHOLE_HISTORY)).toBe(true)
  expect(canSearch(1, { ...WHOLE_HISTORY, order: 'largest' })).toBe(true)
})

it('stays quick with 5,000 videos', () => {
  const many = Array.from({ length: 5000 }, (_, id) => saved(id, `v${id}`, `Kites ${id}`, id))
  const began = performance.now()
  const view = { ...WHOLE_HISTORY, words: 'kites 49', order: 'largest' } as const
  expect(historyEntries(many, failed, 'all', view)[0]).toMatchObject({ item: { id: 4999 } })
  expect(performance.now() - began).toBeLessThan(500)
})
