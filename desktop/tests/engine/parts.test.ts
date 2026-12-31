import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { UnfinishedStore } from '@shared/backend/database/unfinished'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { QueueStore } from '@shared/backend/queue/queue-store'
import type { DownloadEvent } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { ffmpeg, ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

// Every second has a brightness of its own, and there is a tone from 0:13 on. So the test sees and
// hears where a file begins. A full picture comes only every ten seconds.
const SECONDS = 60
const STEP = 3
const PICTURE = [
  ...['-f', 'lavfi', '-i', `color=black:size=320x180:rate=25:duration=${SECONDS}`],
  ...['-vf', `format=yuv420p,geq=lum='16+${STEP}*floor(T)':cb=128:cr=128`, '-g', '250'],
]
const SOUND = [
  ...['-f', 'lavfi', '-i', `sine=frequency=440:duration=${SECONDS}`],
  ...['-af', "volume='gte(t,13)':eval=frame"],
]
const CHAPTERS = [
  { title: 'Dark', start_time: 0, end_time: 15 },
  { title: 'Grey', start_time: 15, end_time: 30 },
  { title: 'Light', start_time: 30, end_time: 60 },
]

let root: string
let local: LocalVideo
/** A recording of a stream, whose clock does not begin at zero, and the same sound as FLAC. */
let recording: LocalVideo
const backends: Backend[] = []

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-parts-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    info['duration'] = SECONDS
    info['chapters'] = CHAPTERS
    info['subtitles'] = { en: [{ ext: 'srt', url: `${new URL(url).origin}/en.srt` }] }
  })
  makeMedia(join(server, 'h264.mp4'), [...PICTURE, '-c:v', 'libopenh264'])
  makeMedia(join(server, 'vp9.webm'), [
    ...[...PICTURE, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8'],
  ])
  makeMedia(join(server, 'aac.m4a'), [...SOUND, '-c:a', 'aac'])
  makeMedia(join(server, 'opus.webm'), [...SOUND, '-c:a', 'libopus'])
  const lines = ['00:00:02,000 --> 00:00:04,000\nEarly', '00:00:15,000 --> 00:00:17,500\nHere']
  writeFileSync(join(server, 'en.srt'), lines.map((line, i) => `${i + 1}\n${line}\n`).join('\n'))
  recording = await serveLocalVideo(join(root, 'recording'), (info) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    const { origin } = new URL(url)
    const picture = { vcodec: 'avc1.42c00c', acodec: 'mp4a.40.2', width: 320, height: 180 }
    info['duration'] = SECONDS
    info['formats'] = [
      { format_id: 'f', url: `${origin}/sound.flac`, ext: 'flac', vcodec: 'none', acodec: 'flac' },
      {
        format_id: 'h',
        url: `${origin}/all.m3u8`,
        ext: 'mp4',
        protocol: 'm3u8_native',
        ...picture,
      },
    ]
  })
  const inRecording = (name: string) => join(root, 'recording', name)
  makeMedia(inRecording('sound.flac'), [...SOUND, '-c:a', 'flac'])
  makeMedia(inRecording('all.m3u8'), [
    ...['-i', join(server, 'h264.mp4'), '-i', join(server, 'aac.m4a'), '-c', 'copy'],
    ...['-output_ts_offset', '64', '-hls_time', '10', '-hls_list_size', '0'],
    ...['-hls_segment_filename', inRecording('all%d.ts')],
  ])
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  for (const { programs } of [local, recording]) programs.ytDlp.keep = keep
}, 60_000)
afterAll(async () => {
  await Promise.all(backends.map((backend) => backend.stopEverything()))
  for (const { server } of [local, recording]) {
    server.close()
    server.closeAllConnections()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

const from = (start: number, end: number | null) => ({ start, end })
const exactly = (start: number, end: number) => ({ start, end, isExact: true as const })

interface How {
  /** As for a site that gives its videos only whole. */
  isWhole?: boolean
  isRecording?: boolean
  subtitles?: { languages: string[]; embed: boolean; format?: 'srt' | 'vtt' }
}

async function begin(name: string, quality: QualityChoice, how: How = {}) {
  const { isWhole, isRecording, subtitles } = how
  const { programs: all } = isRecording ? recording : local
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const events: DownloadEvent[] = []
  const programs = isWhole ? { ...all, ytDlp: { ...all.ytDlp, keep: undefined } } : all
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(database, saveFolder),
    queue: new QueueStore(database),
    unfinished: new UnfinishedStore(database),
    logFolder: join(root, `logs-${name}`),
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  backends.push(backend)
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const choice = { videoId: 'localvid_01', quality, ...(subtitles && { subtitles }) }
  return { backend, events, saveFolder, reply: await backend['download:start'](choice) }
}

async function save(name: string, quality: QualityChoice, how?: How) {
  const { events, saveFolder, reply } = await begin(name, quality, how)
  if (!reply.ok) throw new Error(reply.message)
  const event = await vi.waitFor(
    () => {
      const last = events.findLast((event) => event.type !== 'progress')
      if (last?.type !== 'finished') throw new Error(JSON.stringify(last))
      return last
    },
    { timeout: 90_000, interval: 50 },
  )
  const names = readdirSync(saveFolder)
  const file = join(
    saveFolder,
    names.find((one) => !/\.(srt|vtt)$/.test(one))!,
  )
  const steps = events.flatMap((one) => (one.type === 'progress' ? [one.progress] : []))
  return { names, notes: event.notes, steps, file, saveFolder, ...lookInto(file) }
}

/** What is in a file, and at which second of the video its picture and its sound begin. */
function lookInto(file: string) {
  const show = ['-show_entries', 'stream=codec_name:format=duration', '-show_chapters']
  const { streams, format, chapters } = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', ...show, '-of', 'json', file]).toString(),
  ) as {
    streams: { codec_name: string }[]
    format: { duration: string }
    chapters: { start_time: string; tags: { title: string } }[]
  }
  const look = (args: string[]) =>
    spawnSync(ffmpeg, ['-hide_banner', '-nostats', '-i', file, ...args, '-f', 'null', '-'])
  const filter = 'signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-'
  const light = /YAVG=([\d.]+)/.exec(`${look(['-frames:v', '1', '-vf', filter]).stdout}`)?.[1]
  const heard = `${look(['-map', '0:a', '-af', 'silencedetect=n=-40dB:d=0.3']).stderr}`
  return {
    // The chapters of an MP4 are listed as one, too.
    codecs: streams.map(({ codec_name }) => codec_name).filter((name) => name !== 'bin_data'),
    seconds: Math.round(Number(format.duration)),
    firstPicture: light && Math.abs(Math.round((Number(light) - 16) / STEP)),
    /** How long nothing is heard at the beginning. */
    silence: Math.round(Number(/silence_end: ([\d.]+)/.exec(heard)?.[1] ?? 0) * 10) / 10,
    chapters: chapters.map(({ start_time, tags }) => [tags.title, Number(start_time)]),
  }
}

describe.concurrent('a part of a video', () => {
  it.each([
    ['only that piece', false, 'mkv', ['vp9', 'opus']],
    ['the whole video first', true, 'mkv', ['vp9', 'opus']],
    ['only that piece', false, 'mp4', ['vp9', 'opus']],
  ] as const)(
    'downloads %s, and begins at the full picture before (%s, %s)',
    async (_, isWhole, container, codecs) => {
      const quality = { kind: 'best', container, part: from(13, 22) } as const
      const saved = await save(`middle-${container}-${isWhole}`, quality, { isWhole })
      expect(saved).toMatchObject({ codecs, notes: [], seconds: 12, firstPicture: 10, silence: 3 })
      expect(saved.names).toEqual([`Local clip (0m13s to 0m22s) [localvid_01].${container}`])
      // The rest of the first chapter, and the second one.
      expect(saved.chapters).toEqual([
        ['Dark', 0],
        ['Grey', 5],
      ])
    },
  )

  it.each([false, true])('saves the beginning and the end (whole first: %s)', async (isWhole) => {
    const container = 'mp4'
    const [first, last] = await Promise.all([
      save(`first-${isWhole}`, { kind: 'compatible', part: from(0, 9) }, { isWhole }),
      save(`last-${isWhole}`, { kind: 'best', container, part: from(50, null) }, { isWhole }),
    ])
    expect(first).toMatchObject({ codecs: ['h264', 'aac'], seconds: 9, firstPicture: 0 })
    expect(last).toMatchObject({ seconds: 10, firstPicture: 50, silence: 0 })
    expect(last.names).toEqual(['Local clip (0m50s to end) [localvid_01].mp4'])
  })

  it.each([
    [false, 'mkv', 'mkv'],
    [true, 'webm', 'webm'],
    [false, 'mp4', 'mp4'],
  ] as const)('cuts exactly (whole first: %s, %s)', async (isWhole, container, ending) => {
    const quality = { kind: 'best', container, part: exactly(13, 22) } as const
    const saved = await save(`exact-${container}-${isWhole}`, quality, { isWhole })
    expect(saved).toMatchObject({ notes: [], seconds: 9, firstPicture: 13, silence: 0 })
    // Only the pictures up to the next full one were made again, so it is still the format of the video.
    expect(saved.codecs).toEqual(['vp9', 'opus'])
    expect(saved.names[0]).toMatch(new RegExp(`${ending}$`))
    expect(saved.chapters).toEqual([
      ['Dark', 0],
      ['Grey', 2],
    ])
    expect(saved.steps.map(({ step }) => step)).toContain('cutting')
    const percents = saved.steps.map(({ percent }) => percent ?? 0)
    expect(percents).toEqual([...percents].sort((a, b) => a - b))
  })

  it('converts nothing when the part begins with a full picture', async () => {
    const quality = { kind: 'best', container: 'mkv', part: exactly(20, 25) } as const
    const saved = await save('full-picture', quality)
    expect(saved).toMatchObject({ codecs: ['vp9', 'opus'], seconds: 5, firstPicture: 20 })
  })

  it.each([
    ['opus', undefined, false],
    ['opus', undefined, true],
    ['aac', 'm4a', false],
    ['mp3', 'mp3', false],
  ] as const)('saves sound as %s, exactly from the start', async (codec, format, isWhole) => {
    const quality = { kind: 'audio', format, part: from(13, 22) } as const
    const saved = await save(`sound-${codec}-${isWhole}`, quality, { isWhole })
    expect(saved).toMatchObject({ codecs: [codec], seconds: 9, silence: 0 })
  })

  it.each([false, true])('finds the start in a recording (whole first: %s)', async (isWhole) => {
    const quality = { kind: 'best', container: 'mp4', part: from(33, 42) } as const
    const saved = await save(`recording-${isWhole}`, quality, { isWhole, isRecording: true })
    expect(saved).toMatchObject({ codecs: ['h264', 'aac'], seconds: 12, firstPicture: 30 })
  })

  it.each([false, true])('writes the new length into a FLAC (whole first: %s)', async (isWhole) => {
    const quality = { kind: 'audio', part: from(13, 22) } as const
    const saved = await save(`flac-${isWhole}`, quality, { isWhole, isRecording: true })
    expect(saved).toMatchObject({ codecs: ['flac'], seconds: 9, silence: 0 })
    expect(saved.names[0]).toMatch(/\.flac$/)
  })

  it('saves only the subtitles of the part, with their times from its beginning', async () => {
    const quality = { kind: 'best', container: 'mp4', part: from(13, 22) } as const
    const languages = ['en']
    const [beside, inside, silent] = await Promise.all([
      save('beside', quality, { subtitles: { languages, embed: false, format: 'vtt' } }),
      save('inside', quality, { subtitles: { languages, embed: true } }),
      save(
        'silent',
        { ...quality, part: from(30, 35) },
        { subtitles: { languages, embed: false } },
      ),
    ])
    const text = readFileSync(
      join(
        beside.saveFolder,
        beside.names.find((name) => name.endsWith('.vtt'))!,
      ),
      'utf8',
    )
    expect(text.replace(/\r/g, '').trim()).toBe('WEBVTT\n\n00:05.000 --> 00:07.500\nHere')
    expect(inside.codecs).toContain('mov_text')
    expect(silent.names).toHaveLength(1)
  })

  it('names the chapter in the file', async () => {
    const part = { start: 15, end: 30, title: 'Grey: the middle' }
    const saved = await save('named', { kind: 'audio', part })
    expect(saved.names[0]).toBe('Local clip (Grey the middle, 0m15s to 0m30s) [localvid_01].webm')
  })

  it('does not start with a part after the end', async () => {
    const { reply } = await begin('after', { kind: 'best', part: from(70, 80) })
    expect(reply).toEqual({
      ok: false,
      problem: 'wrong-part',
      message: 'This video ends at 1:00, before the part that you chose.',
    })
  })

  it('writes no command with the addresses of the streams into the log', async () => {
    const { events, reply } = await begin('log', { kind: 'best', part: from(13, 22) })
    expect(reply.ok).toBe(true)
    await vi.waitFor(() => expect(events.at(-1)?.type).toBe('finished'), { timeout: 90_000 })
    const folder = join(root, 'logs-log')
    const log = readdirSync(folder)
      .map((name) => readFileSync(join(folder, name), 'utf8'))
      .join('\n')
    expect(log).toContain('@part 10')
    expect(log).not.toMatch(/ffmpeg command line|out_time/)
  })
})
