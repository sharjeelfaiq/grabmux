import { execFileSync } from 'node:child_process'
import { chmodSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DownloadStep } from '@shared/api'
import type { Programs } from '@shared/backend/engines/programs'
import { startBackend } from '../../../src/backend/start-backend'
import { phone, savedPath } from '../../native/engine'
import { ended, serveVideo, until, type LocalVideo } from '../helpers'

const LINK = 'https://youtu.be/localvid_01'
const withEngine = phone.hasEngine ? describe : describe.skip
jest.setTimeout(20_000)

let video: LocalVideo
let count = 0
beforeEach(async () => (video = await serveVideo()))
afterEach(() => {
  video.server.closeAllConnections()
  video.server.close()
})

/** Replaces FFmpeg for the conversion only. Programs find nothing but those of the app by name. */
const converter = (command: string) => (programs: Programs) => {
  const path = join(phone.root, `converter-${count}`)
  const real = programs.ffmpeg.path
  const lines = [`case "$*" in *libmp3lame*) ${command};; esac`, `exec "${real}" "$@"`]
  writeFileSync(path, ['#!/bin/sh', ...lines, ''].join('\n'))
  chmodSync(path, 0o755)
  return { ...programs, ffmpeg: { ...programs.ffmpeg, path } }
}

/** Looks into the finished sound for a second before the conversion. */
const slowly =
  (change: (programs: Programs) => Programs) =>
  (programs: Programs): Programs => {
    const path = join(phone.root, `prober-${count}`)
    const wait = 'case "$*" in *a:0*) /bin/sleep 1;; esac'
    writeFileSync(path, `#!/bin/sh\n${wait}\nexec "${programs.ffprobe.path}" "$@"\n`)
    chmodSync(path, 0o755)
    return { ...change(programs), ffprobe: { ...programs.ffprobe, path } }
  }

async function start(change = (programs: Programs) => programs) {
  const { client } = startBackend({
    version: '1.0.0',
    isRelease: true,
    databaseName: `mp3-${++count}.db`,
    changePrograms: (programs) => change(video.changePrograms(programs)),
  })
  await client.setSettings({ soundCover: 'none' })
  await client.readDetails(LINK)
  const steps = new Set<DownloadStep>()
  client.onDownloadEvent((event) => {
    if (event.type === 'progress') steps.add(event.progress.step)
  })
  return { client, steps, end: ended(client) }
}

const soundOf = (file: string) => {
  const ffprobe = join(phone.root, 'files/engine/bin/ffprobe')
  const env = { ...process.env, LD_LIBRARY_PATH: join(__dirname, '../../../engine/host') }
  const show = ['-show_entries', 'stream=codec_name,bit_rate', '-of', 'csv=p=0']
  return execFileSync(ffprobe, ['-v', 'error', ...show, '-i', file], { env })
    .toString()
    .trim()
}

withEngine('saving the sound as MP3', () => {
  it.each([
    ['high', 'mp3,320000'],
    ['normal', 'mp3,192000'],
    ['small', 'mp3,128000'],
  ] as const)('works for %s', async (level, sound) => {
    const { client, steps, end } = await start()
    const quality = { kind: 'audio', format: 'mp3', level } as const
    await client.startDownload({ videoId: 'localvid_01', quality })
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(event.notes).toEqual([])
    expect(soundOf(savedPath(event.file)!)).toBe(sound)
    expect(steps).toContain('converting')
    expect(await client.getHistory()).toMatchObject([{ quality }])
  })

  it.each([
    ['opus', /^opus/],
    ['aac', /^aac/],
    ['flac', /^flac/],
    ['wav', /^pcm_s16le/],
  ] as const)('works for the format %s too', async (format, sound) => {
    const { client, end } = await start()
    await client.startDownload({ videoId: 'localvid_01', quality: { kind: 'audio', format } })
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(event.notes).toEqual([])
    expect(soundOf(savedPath(event.file)!)).toMatch(sound)
  })

  it.each([
    ['while it is converted', (change: ReturnType<typeof converter>) => change],
    ['just before that', slowly],
  ])('can be cancelled within two seconds %s', async (_, when) => {
    const { client, steps, end } = await start(when(converter('exec /bin/sleep 60')))
    const quality = { kind: 'audio', format: 'mp3' } as const
    const reply = await client.startDownload({ videoId: 'localvid_01', quality })
    if (!reply.ok) throw new Error(reply.message)
    await until(() => steps.has('converting'))
    const begun = Date.now()
    await client.cancelDownload({ jobId: reply.jobId, keepPartialFiles: false })
    expect((await end).type).toBe('cancelled')
    expect(Date.now() - begun).toBeLessThan(2000)
    expect(await client.getHistory()).toEqual([])
    expect(await client.getUnfinished()).toEqual([])
  })

  it('saves the original sound when it cannot be converted', async () => {
    const { client, end } = await start(converter('exit 1'))
    const quality = { kind: 'audio', format: 'mp3' } as const
    await client.startDownload({ videoId: 'localvid_01', quality })
    const event = await end
    if (event.type !== 'finished') throw new Error(JSON.stringify(event))
    expect(event.notes).toEqual(['original-sound'])
    expect(soundOf(savedPath(event.file)!)).not.toContain('mp3')
    expect(await client.getHistory()).toMatchObject([{ quality: { kind: 'audio' } }])
  })
})
