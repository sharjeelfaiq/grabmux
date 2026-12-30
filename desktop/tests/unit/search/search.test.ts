import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { Search } from '@shared/backend/search/search'
import { openDatabase } from '../../../src/main/database/open-database'

const WORDS = "kites & 'boats'"

let dir: string
let search: Search
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'grabmux-search-'))))
afterEach(async () => {
  await search.stop()
  rmSync(dir, { recursive: true, force: true, maxRetries: 5 })
})

/** A stand-in for yt-dlp that finds this, and writes the words where yt-dlp does. */
function finding(results: object[], { error = '', stays = false } = {}) {
  const lines = results.map(
    (result) => `video ${JSON.stringify({ ...result, playlist_title: WORDS })}\n`,
  )
  const script = join(dir, 'fake.mjs')
  writeFileSync(
    script,
    `import { writeFileSync } from 'node:fs'
     const args = process.argv.slice(2)
     writeFileSync(${JSON.stringify(join(dir, 'args.json'))}, JSON.stringify(args))
     console.error('[debug] Command-line config: ' + JSON.stringify(args))
     console.error('[youtube:search_url] Extracting URL: ' + args.at(-1))
     console.error('[youtube:search_url] Playlist ' + ${JSON.stringify(WORDS)} + ': Downloading')
     process.stdout.write(${JSON.stringify(lines.join(''))})
     if (${JSON.stringify(error)}) { console.error(${JSON.stringify(error)}); process.exitCode = 1 }
     else console.log('list ' + ${JSON.stringify(JSON.stringify({ title: WORDS }))})
     if (${stays}) setInterval(() => {}, 1000)`,
  )
  const program = { path: process.execPath, version: '1', leadingArgs: [script] }
  const programs: Programs = { ytDlp: program, js: program, ffmpeg: program, ffprobe: program }
  const options = {
    programs: () => Promise.resolve(programs),
    logFolder: dir,
    updates: { lookForFix: () => Promise.resolve(undefined) },
    settings: new SettingsStore(openDatabase(':memory:'), dir),
    sessions: { saved: () => Promise.resolve([]) },
  } as unknown as BackendOptions
  search = new Search(options, new Logs(options), new AbortController().signal)
}
const argsOf = () => JSON.parse(readFileSync(join(dir, 'args.json'), 'utf8')) as string[]
const logs = () => readdirSync(dir).filter((name) => name.endsWith('.log'))

it('asks for twenty results at a time, as a guest', async () => {
  const kites = { id: 'kites_00001', title: 'Kites', channel: 'Someone', duration: 61 }
  finding([
    kites,
    { ...kites, id: 'live_000001', live_status: 'is_live' },
    {
      id: 'UCkites',
      title: 'Kite channel',
      ie_key: 'YoutubeTab',
      url: 'https://www.youtube.com/channel/UCLA_DiR1FfKNvjuUpBHmylQ',
    },
    {
      id: 'RDmix',
      title: 'A mix for one person',
      ie_key: 'YoutubeTab',
      url: 'https://www.youtube.com/playlist?list=RDmix_0000001',
    },
  ])
  expect(await search.start({ words: WORDS, from: 20 })).toMatchObject({
    status: 'ok',
    entries: [
      { id: 'kites_00001', channel: 'Someone', durationSeconds: 61, problem: null, list: null },
      { id: 'live_000001', problem: 'live' },
      { title: 'Kite channel', list: 'https://www.youtube.com/channel/UCLA_DiR1FfKNvjuUpBHmylQ' },
    ],
  })
  const args = argsOf()
  expect(args[args.indexOf('--playlist-items') + 1]).toBe('21:40')
  const address = 'https://www.youtube.com/results?search_query=kites%20%26%20%27boats%27'
  expect(args.slice(-2)).toEqual(['--', address])
  expect(args.join(' ')).not.toContain('cookies')
})

it('writes the words into no file', async () => {
  finding([], {
    error: `ERROR: [youtube:search_url] ${WORDS}: Sign in to confirm you are not a bot`,
  })
  const reply = await search.start({ words: WORDS, from: 0 })
  expect(reply).toMatchObject({ status: 'failed', failure: { kind: 'bot-check', site: 'youtube' } })
  const [name] = logs()
  expect(name).toMatch(/-search\.log$/)
  const text = readFileSync(join(dir, name!), 'utf8')
  expect(text).toContain('not a bot')
  expect(text).not.toMatch(/kites|boats/)
  // YouTube is not asked again before the user wants it.
  rmSync(join(dir, 'args.json'))
  expect(await search.start({ words: 'boats', from: 0 })).toMatchObject({ status: 'failed' })
  expect(logs()).toHaveLength(1)
})

it('finds nothing without calling it a failure', async () => {
  finding([])
  expect(await search.start({ words: WORDS, from: 0 })).toEqual({ status: 'ok', entries: [] })
})

it('ends when the user goes on to something else', async () => {
  finding([{ id: 'kites_00001', title: 'Kites' }], { stays: true })
  const reply = search.start({ words: WORDS, from: 0 })
  await expect.poll(() => readdirSync(dir)).toContain('args.json')
  await search.stop()
  expect(await reply).toEqual({ status: 'replaced' })
})
