import { expect, it } from 'vitest'
import { comparePairs, report, secondsOf, type Read } from '../../../scripts/measure-details'

it('divides the time of a read into its steps', () => {
  const lines = [
    { at: 100, text: '> ["yt-dlp.exe"]' },
    { at: 1300, text: '[youtube] localvid_01: Downloading webpage' },
    { at: 2000, text: '[youtube] localvid_01: Downloading tv downgraded client config' },
    { at: 2500, text: '[youtube] localvid_01: Downloading player 0123abcd-tcl' },
    { at: 6500, text: '[youtube] localvid_01: Downloading tv downgraded player API JSON' },
    { at: 7000, text: '[youtube] [jsc:deno] Solving JS challenges using deno' },
    { at: 7100, text: '[debug] [youtube] [jsc:deno] Running deno: deno.exe run -' },
    { at: 8000, text: '[youtube] localvid_01: Downloading player 0123abcd-tv' },
    { at: 12000, text: '[youtube] [jsc:deno] Solving JS challenges using deno' },
    { at: 13000, text: '[debug] Sort order given by extractor: quality' },
  ]
  expect(secondsOf(lines, 13500)).toEqual({
    start: 1.3,
    pages: 1.7,
    player: 8,
    challenges: 2,
    rest: 0.5,
  })
})

const ok = (total: number, players: number, qualities = '1080p'): Read => ({
  status: 'ok',
  total,
  players,
  qualities,
  seconds: { start: 1, pages: 2, player: total - 4, challenges: 0.5, rest: 0.5 },
})

it('writes a table, and leaves out reads that had to fetch the player', () => {
  const text = report([
    { id: 'first', before: ok(15, 2), kept: ok(16, 2) },
    { id: 'second', before: ok(14, 2), kept: ok(5, 0) },
    { id: 'third', before: ok(13, 2), kept: ok(4, 0, '720p') },
    { id: 'gone', before: { status: 'failed', reason: 'private' }, kept: ok(4, 0) },
  ])
  expect(text).toContain('| second | 14.0 s | 5.0 s | 2 and 0 | yes |')
  expect(text).toContain('| gone | private | 4.0 s | - and 0 | - |')
  expect(text).toContain('Middle values of the 2 videos that found a kept player')
  expect(text).toContain('| All | 14.0 s | 5.0 s |')
  expect(text).toContain('The same list of qualities: 2 of 3 videos.')
  expect(text).toContain('third kept: 720p')
})

it('takes turns, and stops when YouTube asks for it', async () => {
  const turns: string[] = []
  const pairs = await comparePairs(
    ['a', 'b', 'c'],
    (id, way) => {
      turns.push(`${id} ${way}`)
      return Promise.resolve(id === 'c' ? { status: 'stopped', reason: 'bot-check' } : ok(5, 0))
    },
    () => Promise.resolve(),
  )
  expect(turns).toEqual(['a before', 'a kept', 'b kept', 'b before', 'c before'])
  expect(pairs.map(({ id }) => id)).toEqual(['a', 'b'])
})
