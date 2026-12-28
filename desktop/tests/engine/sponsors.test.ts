import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { DownloadEvent, Settings } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { SponsorBlock } from '@shared/backend/parts/sponsor-block'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo, type DownloadRequest } from '@shared/backend/downloads/download-video'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { removeSponsors } from '@shared/backend/parts/sponsor-parts'
import { planSplit } from '@shared/backend/parts/split-video'
import type { QualityChoice } from '@shared/facts/video/quality'
import { USUAL_SPONSORS } from '@shared/facts/parts/sponsors'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { COLOURS, colourAt, look, SECONDS, serveMinute, TONE } from './local-minute'
import { ffmpeg, makeMedia, type LocalVideo } from './local-video'

const video = { id: 'localvid_01', title: 'A concert', durationSeconds: SECONDS }
const MARK = '[SponsorBlock] Sponsor'
const part = (start: number, end: number) => ({ kind: 'sponsor', start, end }) as const
const GREEN = part(10, 30)
const chapters = [
  { title: 'One', startSeconds: 0, endSeconds: 40 },
  { title: 'Two', startSeconds: 40, endSeconds: SECONDS },
]

let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-sponsors-'))
  local = await serveMinute(join(root, 'server'))
}, 60_000)
afterAll(() => {
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function save(name: string, quality: QualityChoice, how: Partial<DownloadRequest>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const { programs, infoJson } = local
  const settings = downloadSettings(quality, [180])
  const request = { programs, infoJson, video, saveFolder, settings, chapters, ...how }
  const result = await downloadVideo(request).result
  if (result.status !== 'saved') throw new Error(JSON.stringify(result))
  return { ...result, saveFolder }
}

/** Every picture and sound of a file, as an error if one cannot be shown at its time. */
const play = (file: string) =>
  execFileSync(ffmpeg, ['-v', 'error', '-xerror', '-i', file, '-f', 'null', '-'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })

describe.concurrent('sponsor parts', () => {
  it.each([
    ['mkv', { kind: 'best', container: 'mkv' }, ['vp9', 'opus']],
    ['mp4', { kind: 'compatible' }, ['h264', 'aac']],
  ] as const)('are left out of an %s, with their subtitles', async (ending, quality, codecs) => {
    const steps: number[] = []
    const { file, notes, saveFolder } = await save(ending, quality, {
      sponsors: { how: 'remove', parts: [GREEN] },
      subtitles: { tracks: [{ id: 'en', name: 'English', isAutomatic: false }], embed: false },
      onRemoving: (done) => steps.push(done),
    })
    expect(notes).toEqual([])
    expect(look(file)).toMatchObject({ codecs, seconds: 40, chapters: ['0 One', '20 Two'] })
    expect([9, 11, 39].map((second) => colourAt(file, second))).toEqual(['red', 'blue', 'blue'])
    expect(steps[0]).toBe(0)
    // All that is said was in that part.
    expect(readdirSync(saveFolder)).toHaveLength(1)
    play(file)
  })

  it.each([
    ['opus', { kind: 'audio' }],
    ['mp3', { kind: 'audio', format: 'mp3' }],
  ] as const)('are left out of sound: %s', async (name, quality) => {
    // It ends with one, and begins with one.
    const parts = [part(0, 5.5), part(20, 30.25), part(50, SECONDS)]
    const { file, notes } = await save(name, quality, { sponsors: { how: 'remove', parts } })
    expect(notes).toEqual([])
    expect(look(file).seconds).toBe(34)
  })

  it('are marked between the chapters, and everything stays', async () => {
    const quality = { kind: 'compatible' } as const
    const { file } = await save('marked', quality, { sponsors: { how: 'mark', parts: [GREEN] } })
    expect(look(file)).toMatchObject({
      seconds: SECONDS,
      chapters: ['0 One', `10 ${MARK}`, '30 One', '40 Two'],
    })
    expect(colourAt(file, 20)).toBe('green')
  })

  it('are left out of a part of a video and of the files of its chapters', async () => {
    const quality = { kind: 'compatible' } as const
    const sponsors = { how: 'remove', parts: [GREEN] } as const
    const [ofPart, ofChapters] = await Promise.all([
      save('part', quality, {
        sponsors: { ...sponsors, parts: [GREEN] },
        part: { start: 4, end: 50 },
      }),
      save('split', quality, {
        sponsors: { ...sponsors, parts: [GREEN] },
        split: planSplit({ chapters }, {}),
      }),
    ])
    expect(look(ofPart.file).seconds).toBe(26)
    expect(colourAt(ofPart.file, 7)).toBe('blue')
    const [one, two] = ofChapters.files!.map(({ file }) => look(file).seconds)
    expect(one).toBe(20)
    // It begins at a full picture, and there is one every two seconds.
    expect([20, 21, 22]).toContain(two)
  })

  it('stay where no full picture follows soon enough, and the app says so', async () => {
    // The last full picture before the end of it is at 12 seconds.
    const parts = [part(12.1, 13.5), part(34, 40)]
    const quality = { kind: 'compatible' } as const
    const { file, notes } = await save('short', quality, { sponsors: { how: 'remove', parts } })
    expect(notes).toEqual(['sponsors-left'])
    expect(look(file).seconds).toBe(54)
  })

  it.each(['mp4', 'mkv'])(
    'leaves clean joins where pictures need later ones: %s',
    async (ending) => {
      const workFolder = join(root, `late-${ending}`)
      mkdirSync(workFolder)
      const merged = join(workFolder, `video.${ending}`)
      const codecs = ['-c:v', 'mpeg4', '-bf', '2', '-c:a', ending === 'mp4' ? 'aac' : 'libopus']
      makeMedia(merged, [...COLOURS.slice(0, 4), ...TONE, ...COLOURS.slice(4), ...codecs])
      const request = {
        ...{ programs: local.programs, video, chapters: [], saveFolder: root, infoJson: '' },
        settings: downloadSettings({ kind: 'compatible' }, [180]),
        sponsors: { how: 'remove', parts: [part(10, 30), part(45.3, 50.2)] },
      } as unknown as DownloadRequest
      const before: MergedVideo = {
        ...{ request, workFolder, merged, parts: [], isStopped: () => false },
        onStart: () => undefined,
      }
      const { video: after, isComplete } = await removeSponsors(before)
      expect(isComplete).toBe(true)
      const { seconds } = look(after.merged)
      expect(seconds).toBeGreaterThanOrEqual(35)
      expect(seconds).toBeLessThanOrEqual(38)
      expect(colourAt(after.merged, 9)).toBe('red')
      expect(colourAt(after.merged, 13)).toBe('blue')
      play(after.merged)
    },
  )
})

/** The whole way: the settings, what the service answers, and the saved video. */
async function start(name: string, change: Partial<Settings>, answer: () => Promise<Response>) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const settings = new SettingsStore(openDatabase(':memory:'), saveFolder)
  settings.set({ ...USUAL_SPONSORS, ...change })
  const events: DownloadEvent[] = []
  let asked = 0
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(local.programs),
    settings,
    sponsorBlock: new SponsorBlock({ fetch: () => (asked++, answer()) }),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  const run = async (quality: QualityChoice) => {
    events.length = 0
    await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
    expect(await backend['download:start']({ videoId: video.id, quality })).toMatchObject({
      ok: true,
    })
    for (;;) {
      const last = events.at(-1)
      if (last?.type === 'finished') return last
      if (last && last.type !== 'progress') throw new Error(JSON.stringify(last))
      await new Promise((done) => setTimeout(done, 25))
    }
  }
  return { backend, run, asked: () => asked }
}
const found = (segment: number[]) =>
  Promise.resolve(
    new Response(
      JSON.stringify([{ videoID: video.id, segments: [{ category: 'sponsor', segment }] }]),
    ),
  )

it('asks once for a video, and saves it whole when the user wants that', async () => {
  const remove = { sponsorParts: 'remove' } as const
  const { backend, run, asked } = await start('backend', remove, () => found([10, 30]))
  const about = { id: video.id, durationSeconds: SECONDS }
  expect(await backend['sponsors:find'](about)).toEqual({ status: 'found', parts: [GREEN] })
  const shorter = await run({ kind: 'compatible' })
  expect(shorter.notes ?? []).toEqual([])
  expect(look(shorter.file).seconds).toBe(40)
  const whole = await run({ kind: 'compatible', keepsSponsors: true })
  expect(look(whole.file).seconds).toBe(SECONDS)
  expect(asked()).toBe(1)
}, 60_000)

it.each([
  ['no-sponsors', () => found([80, 90])],
  ['sponsors-unknown', () => Promise.reject(new Error('offline'))],
] as const)(
  'saves the whole video and says why: %s',
  async (note, answer) => {
    const { run } = await start(note, { sponsorParts: 'mark' }, answer)
    const { file, notes } = await run({ kind: 'audio' })
    expect(notes).toEqual([note])
    expect(look(file).seconds).toBe(SECONDS)
  },
  60_000,
)

it('does not ask before the user wants it', async () => {
  const { run, asked } = await start('off', {}, () => found([10, 30]))
  expect((await run({ kind: 'audio' })).notes ?? []).toEqual([])
  expect(asked()).toBe(0)
}, 60_000)
