import { beforeEach, expect, it, vi } from 'vitest'
import type { GrabmuxApi, HistoryList, ListEntry, ListReply, ListVideoReply } from '@shared/api'

const entry = (id: string, more: Partial<ListEntry> = {}): ListEntry => ({
  id,
  title: `Kites ${id}`,
  durationSeconds: 60,
  publishedOn: '2020-05-05',
  thumbnailUrl: null,
  problem: null,
  list: null,
  channel: null,
  ...more,
})
const openList = vi.fn<GrabmuxApi['openList']>()
const readListVideo = vi.fn<GrabmuxApi['readListVideo']>()
const closeList = vi.fn(() => Promise.resolve(null))
const getHistory = vi.fn<GrabmuxApi['getHistory']>()
const getRemembered = vi.fn<GrabmuxApi['getRemembered']>()
const getFailed = vi.fn<GrabmuxApi['getFailed']>().mockResolvedValue([])
const answers = { openList, readListVideo, closeList, getHistory, getRemembered, getFailed }
vi.stubGlobal(
  'grabmux',
  new Proxy(answers, {
    get: (known, name) =>
      name in known ? known[name as keyof typeof known] : () => new Promise(() => undefined),
  }),
)
const { useListStore } = await import('@shared/ui/lists/list-store')
const { shownOf, viewTexts } = await import('@shared/ui/lists/list-view')

const PLAYLIST = 'https://www.youtube.com/playlist?list=PLkites_0000001'
const store = () => useListStore.getState()
const shown = () => shownOf(store()).videos.map(({ entry }) => entry.id)
/** Those that would be saved. */
const wanted = () => shown().filter((id) => store().ticked.has(id))
async function open(entries: ListEntry[], link = PLAYLIST) {
  const more = { isComplete: true, isCutOff: false }
  const reply: ListReply = {
    status: 'ok',
    title: 'Kites',
    owner: null,
    count: null,
    entries,
    ...more,
  }
  openList.mockResolvedValue(reply)
  await store().open(link)
}
beforeEach(() => {
  readListVideo.mockReset()
  getHistory.mockResolvedValue([])
  getRemembered.mockResolvedValue([])
})

it('saves only what is shown, and brings the ticks back with the others', async () => {
  await open([entry('a'), entry('b', { title: 'Boats' }), entry('c'), entry('d')])
  store().tick('c', false)
  store().changeFilter({ words: 'kites' })
  expect(shown()).toEqual(['a', 'c', 'd'])
  expect(wanted()).toEqual(['a', 'd'])
  expect(viewTexts(store()).matching).toBe('3 videos match')
  store().changeFilter({ words: '' })
  expect(wanted()).toEqual(['a', 'b', 'd'])
  expect(viewTexts(store())).toMatchObject({ matching: null, canClear: false })
})

it('says which of the two lengths is wrong', async () => {
  await open([entry('a')])
  store().changeFilter({ shortest: '1:30', longest: 'soon' })
  expect(viewTexts(store())).toMatchObject({
    shortestProblem: null,
    longestProblem: expect.stringContaining('Write a length in minutes') as string,
  })
  store().changeFilter({ longest: '' })
  expect(viewTexts(store()).longestProblem).toBeNull()
})

it('takes the newest ones of a channel that match', async () => {
  const videos = Array.from({ length: 40 }, (_, index) =>
    entry(`${index}`, { title: index % 2 ? 'Kites' : 'Boats' }),
  )
  await open(videos, 'https://www.youtube.com/@kites/videos')
  expect(wanted()).toHaveLength(10)
  store().changeFilter({ words: 'kites' })
  expect(wanted()).toEqual(['1', '3', '5', '7', '9', '11', '13', '15', '17', '19'])
  // The oldest come first, but the newest are still those that are wanted.
  store().changeOrder('reverse')
  store().tickFirst(2)
  expect(wanted()).toEqual(['3', '1'])
  // What the user ticks alone stays.
  store().tick('5', true)
  store().changeFilter({ words: 'kit' })
  expect(wanted()).toEqual(['5', '3', '1'])
})

it('reads what the list does not tell, only where that can change the answer', async () => {
  await open([
    entry('a', { publishedOn: null }),
    entry('b', { publishedOn: null, title: 'Boats' }),
    entry('c', { publishedOn: null }),
    entry('d', { publishedOn: null, problem: 'private' }),
    entry('e', { publishedOn: null }),
  ])
  const day = new Date().toISOString().slice(0, 10)
  const answer = (publishedOn: string | null): ListVideoReply => ({
    publishedOn,
    durationSeconds: 7,
    stop: null,
  })
  readListVideo
    .mockResolvedValueOnce(answer(day))
    .mockResolvedValueOnce(answer('2020-01-01'))
    .mockResolvedValueOnce(answer(null))
  store().changeFilter({ words: 'kites', period: 'week' })
  expect(shown()).toEqual([])
  expect(viewTexts(store()).missing).toMatchObject({
    text: expect.stringContaining('the date of 3 videos') as string,
    button: 'Read 3 videos',
  })
  await store().readMissing()
  expect(readListVideo.mock.calls).toEqual([[{ id: 'a' }], [{ id: 'c' }], [{ id: 'e' }]])
  expect(wanted()).toEqual(['a'])
  expect(viewTexts(store())).toMatchObject({
    missing: null,
    notes: ['Left out, because the site does not tell the date: 1 video.'],
  })
})

it('stops at the first refusal of the site, and when the user wants something else', async () => {
  const unknown = { publishedOn: null, durationSeconds: null }
  const refused = { kind: 'bot-check' as const, log: null }
  await open([entry('a', unknown), entry('b', unknown), entry('c', unknown)])
  store().changeFilter({ longest: '5' })
  readListVideo.mockResolvedValueOnce({ ...unknown, stop: refused })
  await store().readMissing()
  expect(readListVideo).toHaveBeenCalledTimes(1)
  expect(store()).toMatchObject({ reading: null, readProblem: refused })

  let tell: (reply: ListVideoReply) => void = () => undefined
  readListVideo.mockReturnValueOnce(new Promise((done) => (tell = done)))
  const reading = store().readMissing()
  expect(viewTexts(store()).reading).toBe('0 of 3 videos read...')
  store().stopReading()
  tell({ publishedOn: null, durationSeconds: 60, stop: null })
  await reading
  expect(readListVideo).toHaveBeenCalledTimes(2)
  expect(shown()).toEqual([])
  expect(viewTexts(store()).missing?.text).toContain('the length of 3 videos')
})

it('says that older dates of a list are rough, until they are read', async () => {
  await open([entry('a'), entry('b', { publishedOn: '2021-01-01' })])
  store().changeOrder('newest')
  expect(shown()).toEqual(['b', 'a'])
  expect(viewTexts(store()).notes).toEqual([expect.stringContaining('only roughly')])
  store().changeOrder('list')
  expect(viewTexts(store()).notes).toEqual([])
})

it('gives no tick to what was saved before, whatever its title is now', async () => {
  const saved = { quality: { kind: 'best' as const }, file: 'C:\\a', finishedAt: 1, bytes: 5 }
  const inHistory: HistoryList[number] = {
    ...saved,
    id: 1,
    videoId: 'b',
    title: 'Another title',
    durationSeconds: 1,
  }
  getHistory.mockResolvedValue([inHistory])
  // This one has the name of another site.
  getRemembered.mockResolvedValue([
    { ...saved, videoId: 'c', bytes: null },
    { ...saved, videoId: 'tiktok:d' },
  ])
  const four = [entry('a'), entry('b'), entry('c'), entry('d')]
  await open(four)
  expect(wanted()).toEqual(['a', 'd'])
  store().tick('b', true)
  expect(wanted()).toEqual(['a', 'b', 'd'])
  store().tickAll(true)
  expect(wanted()).toEqual(['a', 'b', 'c', 'd'])
  store().tickNew()
  expect(wanted()).toEqual(['a', 'd'])
  // The newest two of a channel are these two, and one of them is there already.
  await open(four, 'https://www.youtube.com/@kites/videos')
  store().tickFirst(2)
  expect(wanted()).toEqual(['a'])
})
