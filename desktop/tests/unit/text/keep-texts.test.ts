import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { FailureKind } from '@shared/facts/problems/failures'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import { TextStore, type KeptText } from '@shared/backend/database/texts'
import type { Job } from '@shared/backend/downloads/job'
import { KeepTexts } from '@shared/backend/text/keep-texts'
import { ASKED_TOO_OFTEN, type VideoTexts } from '@shared/backend/text/video-texts'
import { openDatabase, textsIn } from '../../../src/main/database/open-database'

const own = { id: 'de', name: 'German', isAutomatic: false }
const automatic = { id: 'en-orig', name: 'English', isAutomatic: true }
const textIn = (track: typeof own, words = 'hello there'): KeptText => ({
  ...{ title: 'Kites', tracks: [own, automatic], track },
  paragraphs: [{ seconds: 0, text: words, lines: [{ at: 0, seconds: 0 }] }],
})

let folder: string
let history: HistoryStore
let settings: SettingsStore
let texts: TextStore
let closing: AbortController
let keeping: KeepTexts
type Loaded = Awaited<ReturnType<VideoTexts['load']>>
const loader = {
  load: vi.fn<
    (input: { videoId: string }, signal: AbortSignal, isTextWanted?: boolean) => Promise<Loaded>
  >(),
  loadTrack: vi.fn<(...input: unknown[]) => Promise<Loaded>>(),
}
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-keep-'))
  const database = openDatabase(':memory:')
  history = new HistoryStore(database)
  settings = new SettingsStore(database, folder)
  texts = new TextStore(textsIn(':memory:'))
  closing = new AbortController()
  loader.load.mockReset().mockResolvedValue({ status: 'ok', text: textIn(own) })
  loader.loadTrack.mockReset().mockResolvedValue({ status: 'ok', text: textIn(own) })
  const options = { settings, history, texts, queuePauseMs: 0 }
  keeping = new KeepTexts(options, () => loader as unknown as VideoTexts, closing.signal)
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const jobOf = (id: string, more: object = {}, quality: object = { kind: 'best' }) =>
  ({
    details: { id, title: 'Kites', subtitles: [own, automatic], isLive: false, ...more },
    quality,
    infoJson: '{}',
  }) as unknown as Job
const add = (id: string) =>
  history.add({ id, title: id, durationSeconds: 60 }, { kind: 'best' }, `C:\\${id}.mp4`)
const failed = (kind: FailureKind): Loaded => ({
  ...{ status: 'failed', message: 'No.' },
  failure: { kind, log: null },
})
const loaded = () => vi.waitFor(() => expect(keeping.isBusy).toBe(false))
const added = () => vi.waitFor(() => expect(keeping.state().adding).toBeNull())

/** Subtitles that a download has just loaded. */
async function hear(job: Job, tracks: (typeof own)[]): Promise<void> {
  const files = tracks.map((track) => {
    const file = join(folder, `${track.id}.srt`)
    writeFileSync(file, `1\n00:00:01,000 --> 00:00:02,000\nIn ${track.name}\n`)
    return { track, file }
  })
  await keeping.hearing(job)?.(files)
}

it('takes the text of subtitles that are saved anyway, without another request', async () => {
  const job = jobOf('kites_00001')
  await hear(job, [automatic, own])
  keeping.saved(job)
  // The language that is spoken, because Settings names none.
  expect(texts.get('kites_00001')).toMatchObject({
    ...{ track: automatic, tracks: [own, automatic] },
    paragraphs: [{ seconds: 1, text: 'In English' }],
  })
  settings.set({ subtitleLanguages: ['de'] })
  await hear(job, [automatic, own])
  keeping.saved(job)
  expect(texts.get('kites_00001')?.track).toEqual(own)
  expect(loader.loadTrack).not.toHaveBeenCalled()
})

it('asks once for a video without saved subtitles, and never again after a no', async () => {
  keeping.saved(jobOf('kites_00001'))
  expect(keeping.isBusy).toBe(true)
  await loaded()
  expect(texts.get('kites_00001')?.track).toEqual(own)
  expect(loader.loadTrack.mock.calls[0]?.[1]).toEqual(automatic)

  // It is known already.
  keeping.saved(jobOf('kites_00001'))
  // Its subtitles were wanted, and the site did not give them out.
  await hear(jobOf('hills_00001'), [])
  keeping.saved(jobOf('hills_00001'))
  await loaded()
  expect(loader.loadTrack).toHaveBeenCalledTimes(1)

  loader.loadTrack.mockResolvedValue({ status: 'failed', message: ASKED_TOO_OFTEN })
  keeping.saved(jobOf('boats_00001'))
  await loaded()
  expect(loader.loadTrack).toHaveBeenCalledTimes(2)
  expect(texts.known()).toEqual(new Set(['kites_00001']))
})

it('asks nothing for what has no text, and nothing after a bot check or when it is off', async () => {
  keeping.saved(jobOf('quiet_00001', { subtitles: [] }))
  keeping.saved(jobOf('live_000001', { isLive: true }))
  keeping.saved(jobOf('photo_00001', {}, { kind: 'photo' }))
  settings.set({ keepTexts: false })
  expect(keeping.hearing(jobOf('off_0000001'))).toBeUndefined()
  keeping.saved(jobOf('off_0000001'))
  settings.set({ keepTexts: true })
  await loaded()
  expect(loader.loadTrack).not.toHaveBeenCalled()
  // Nobody has to ask for this one again.
  expect(texts.known()).toEqual(new Set(['quiet_00001']))
  expect(texts.size()).toEqual({ videos: 0, bytes: 0 })
})

it('lets no fault of the texts reach a download', async () => {
  const broken = new TextStore({
    open: () => {
      throw new Error('disk full')
    },
    remove: () => undefined,
  })
  const options = { settings, history, texts: broken, queuePauseMs: 0 }
  const other = new KeepTexts(options, () => loader as unknown as VideoTexts, closing.signal)
  other.saved(jobOf('kites_00001'))
  await vi.waitFor(() => expect(other.isBusy).toBe(false))
  other.tidy()
  other.delete()
  expect(other.state()).toMatchObject({ videos: 0, bytes: 0, missing: 0 })
})

it('adds the texts of older videos, once for each', async () => {
  for (const id of ['one_0000001', 'two_0000001', 'three_00001', 'two_0000001']) add(id)
  add('status:abc.mp4')
  expect(keeping.state()).toMatchObject({ videos: 0, missing: 3, requests: 6, adding: null })
  loader.load.mockImplementation(({ videoId }) =>
    Promise.resolve(
      videoId === 'one_0000001'
        ? { status: 'none', description: '' }
        : videoId === 'two_0000001'
          ? failed('private')
          : { status: 'ok', text: textIn(automatic), description: 'Below it' },
    ),
  )
  keeping.add()
  keeping.add()
  expect(keeping.state().adding).toEqual({ done: 0, all: 3 })
  await added()
  expect(loader.load).toHaveBeenCalledTimes(3)
  expect(texts.description('three_00001')).toBe('Below it')
  // Without subtitles or without the video there is nothing to ask for again.
  expect(keeping.state()).toMatchObject({ videos: 1, missing: 0, problem: null })
})

it('asks only for the words below a video whose text is here, which is one request less', async () => {
  add('one_0000001')
  texts.put('one_0000001', textIn(own))
  add('two_0000001')
  texts.putDescription('two_0000001', 'Here already')
  expect(keeping.state()).toMatchObject({ videos: 2, missing: 2, requests: 3 })
  loader.load.mockImplementation((_input, _signal, isTextWanted) =>
    Promise.resolve(
      isTextWanted
        ? // The post has lost its words meanwhile.
          { status: 'ok', text: textIn(automatic), description: '' }
        : { status: 'none', description: 'Below it' },
    ),
  )
  keeping.add()
  await added()
  expect(loader.load.mock.calls.map(([, , isTextWanted]) => isTextWanted)).toEqual([true, false])
  expect(texts.get('one_0000001')?.track).toEqual(own)
  expect(texts.description('one_0000001')).toBe('Below it')
  expect(texts.description('two_0000001')).toBe('Here already')
  expect(keeping.state().missing).toBe(0)
})

it('keeps the words below everything that is saved, without another request', () => {
  const info = (description?: string) => ({ infoJson: JSON.stringify({ description }) })
  keeping.saved({
    ...jobOf('sound_00001', { subtitles: [] }, { kind: 'audio' }),
    ...info('A\r\nB'),
  })
  keeping.saved({
    ...jobOf('photo_00001', { subtitles: [] }, { kind: 'photo' }),
    ...info('#kites'),
  })
  keeping.saved({ ...jobOf('silent_0001', { subtitles: [] }), ...info() })
  expect(texts.description('sound_00001')).toBe('A\nB')
  expect(texts.description('photo_00001')).toBe('#kites')
  expect(texts.description('silent_0001')).toBe('')
  // Saved once more after its words were deleted from the site.
  keeping.saved({ ...jobOf('photo_00001', { subtitles: [] }, { kind: 'photo' }), ...info('') })
  expect(texts.description('photo_00001')).toBe('#kites')
  settings.set({ keepTexts: false })
  keeping.saved({ ...jobOf('off_0000001', { subtitles: [] }), ...info('Not wanted') })
  expect(texts.description('off_0000001')).toBeUndefined()
  expect(loader.loadTrack).not.toHaveBeenCalled()
  expect(loader.load).not.toHaveBeenCalled()
})

it('stops at the first sign that a site had enough, and when the user wants it', async () => {
  for (const id of ['one_0000001', 'two_0000001', 'three_00001']) add(id)
  for (const reply of [
    failed('bot-check'),
    failed('rate-limit'),
    failed('network'),
    { status: 'failed', message: ASKED_TOO_OFTEN } as const,
  ]) {
    loader.load.mockReset().mockResolvedValue(reply)
    keeping.add()
    await added()
    expect(loader.load).toHaveBeenCalledTimes(1)
    expect(keeping.state()).toMatchObject({ missing: 3, problem: expect.any(String) as string })
  }
  let answer: (loaded: Loaded) => void = () => undefined
  loader.load.mockReset().mockImplementation(() => new Promise((done) => (answer = done)))
  keeping.add()
  expect(keeping.state().problem).toBeNull()
  keeping.stop()
  answer({ status: 'stopped' })
  await added()
  expect(loader.load).toHaveBeenCalledTimes(1)
  expect(keeping.state()).toMatchObject({ missing: 3, problem: null })
})

it('keeps what the user reads of a saved video, and forgets removed ones', () => {
  const id = add('kites_00001')
  keeping.loaded('kites_00001', { text: textIn(own) })
  keeping.loaded('other_00001', { text: textIn(own) })
  expect(texts.known()).toEqual(new Set(['kites_00001']))
  history.remove(id)
  keeping.tidy()
  expect(texts.known().size).toBe(0)
  keeping.loaded('kites_00001', { text: textIn(own) })
  expect(texts.known().size).toBe(0)
})

it('is closed only once what was being loaded has ended', async () => {
  add('older_00001')
  const ends: ((loaded: Loaded) => void)[] = []
  const wait = () => new Promise<Loaded>((done) => void ends.push(done))
  loader.load.mockImplementation(wait)
  loader.loadTrack.mockImplementation(wait)
  keeping.saved(jobOf('kites_00001'))
  keeping.add()
  closing.abort()
  let isClosed = false
  const closed = keeping.close().then(() => (isClosed = true))
  expect(ends).toHaveLength(2)
  ends[0]?.({ status: 'stopped' })
  await new Promise((done) => setTimeout(done, 10))
  expect(isClosed).toBe(false)
  ends[1]?.({ status: 'stopped' })
  await closed
})
