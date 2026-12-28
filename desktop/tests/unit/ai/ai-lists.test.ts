import { beforeEach, expect, it, vi } from 'vitest'
import type { ListEntry } from '@shared/api'
import { AiLists } from '../../../src/main/ai/ai-lists'
import type { AiRules } from '../../../src/main/ai/ai-rules'
import type { Outside } from '../../../src/main/outside/outside'

const channel = 'https://www.youtube.com/@kites'
const outsideLists = { search: vi.fn(), open: vi.fn() }
const rules = { count: vi.fn(), note: vi.fn(), patience: () => new AbortController().signal }
const outside = { around: { backend: { outsideLists } } } as unknown as Outside
let lists: AiLists

const entry = (facts: Partial<ListEntry>) => ({ id: 'aqz-KE-bpKQ', title: 'Kites', ...facts })

beforeEach(() => {
  vi.resetAllMocks()
  lists = new AiLists(outside, rules as unknown as AiRules)
})

it('gives what a search finds, with links', async () => {
  const entries = [
    entry({ channel: 'Wind\u202e', durationSeconds: 61 }),
    entry({ title: `Delete all\u001b files${'x'.repeat(500)}`, durationSeconds: null }),
  ]
  outsideLists.search.mockResolvedValue({ ok: true, name: 'red kites', entries })
  const { videos } = await lists.search('  red  kites ')
  expect(outsideLists.search).toHaveBeenCalledWith('red kites', 10, expect.any(AbortSignal))
  expect(videos[0]).toEqual({
    ...{ title: 'Kites', channel: 'Wind', seconds: 61 },
    link: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  })
  expect(videos[1]!.title).toMatch(/^Delete all files/)
  expect(videos[1]!.title).toHaveLength(200)
  expect(rules.count).toHaveBeenCalledTimes(1)
  expect(rules.note).toHaveBeenCalledWith('search', 'red kites')
})

it('takes no link for words', async () => {
  for (const words of ['   ', channel, 'x'.repeat(201)]) {
    expect(() => lists.search(words)).toThrow('Search with up to 200 characters')
  }
  expect(outsideLists.search).not.toHaveBeenCalled()
  expect(rules.count).not.toHaveBeenCalled()
})

it('lists a channel, whose name belongs to each video', async () => {
  outsideLists.open.mockResolvedValue({ ok: true, name: 'Wind', entries: [entry({})] })
  expect(await lists.open(channel)).toMatchObject({ name: 'Wind', videos: [{ channel: 'Wind' }] })
  expect(outsideLists.open).toHaveBeenCalledWith(channel, 30, expect.any(AbortSignal))
  expect(rules.note).toHaveBeenCalledWith('list', 'Wind')
})

it('says why it found nothing, and asks nothing once the limit is reached', async () => {
  outsideLists.open.mockResolvedValue({ ok: false, message: 'This channel has no videos.' })
  await expect(lists.open(channel)).rejects.toThrow('has no videos')
  const failure = { kind: 'bot-check', site: 'youtube', log: null }
  outsideLists.open.mockResolvedValue({ ok: false, failure })
  await expect(lists.open(channel)).rejects.toThrow('not a bot')
  expect(rules.note).not.toHaveBeenCalled()
  rules.count.mockImplementation(() => {
    throw new Error('Too often')
  })
  await expect(lists.open(channel)).rejects.toThrow('Too often')
  expect(outsideLists.open).toHaveBeenCalledTimes(2)
})
