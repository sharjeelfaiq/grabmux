import type { DownloadEvent } from '@shared/api'
import { latestRelease, previewOf, type Fetch } from '@shared/backend/engines/releases'
import type { QualityChoice } from '@shared/facts/video/quality'
import { startBackend } from '../../src/backend/start-backend'
import { savedFile } from '../../src/platform/saving'
import { EngineStore, YT_DLP } from '../../src/backend/engine-store'
import { selfTest } from '../../src/backend/self-test'
import engine from '../../modules/grabmux-engine'
import { videoInfo } from '../video-info'
import { check, same, test, until } from './harness'
import { control, SERVER, useLocalVideo } from './local-video'

// The whole backend on Android. The streams come from scripts/emulator/video-server.mjs.
export const LINK = 'https://youtu.be/localvid_01'

// YouTube has no picture of the clip, so the video server gives one.
const usualFetch = globalThis.fetch
globalThis.fetch = (address, init) =>
  String(address).startsWith('https://i.ytimg.com/')
    ? usualFetch(`${SERVER}/cover.webp`, init)
    : usualFetch(address, init)

let count = 0
export async function start({ isTikTok = false, retrySleep = '', seconds = 3 } = {}) {
  await control('')
  return startBackend({
    version: '1.0.0',
    isRelease: false,
    databaseName: `test-${Date.now()}-${count++}.db`,
    changePrograms: await useLocalVideo({ isTikTok, seconds }),
    retrySleep,
  })
}
type Started = Awaited<ReturnType<typeof start>>

export async function download({ client }: Started, quality: QualityChoice) {
  const events: DownloadEvent[] = []
  const stop = client.onDownloadEvent((event) => void events.push(event))
  const reply = await client.startDownload({ videoId: 'localvid_01', quality })
  check(reply.ok, JSON.stringify(reply))
  return {
    events,
    jobId: reply.jobId,
    end: async () => {
      await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
      stop()
      return events.find(({ type }) => type !== 'progress')!
    },
  }
}

test('passes its own test of the engine', async () => {
  await selfTest(await new EngineStore().prepare())
})

// GitHub answers few questions without an account, so the computer of the tests asks it.
const askThroughServer: Fetch = (url, init) =>
  fetch(`${SERVER}/github${new URL(url).pathname}`, init)

test('replaces yt-dlp with the newest one from GitHub, and goes back', async () => {
  const folder = `${engine.folders().files}/engine-test-${Date.now()}`
  const open = () => new EngineStore(folder, '2000.1.1')
  const release = await latestRelease(YT_DLP, askThroughServer)
  const refused = await open()
    .install({ ...release, sha256: '0'.repeat(64) }, selfTest)
    .catch((error: Error) => error.message)
  check(String(refused).includes('checksum'), `With another checksum: ${String(refused)}`)
  same((await open().prepare()).ytDlp.version, '2000.1.1', 'After the refused one')

  await open().install(release, selfTest)
  const { ytDlp } = await open().prepare()
  same(ytDlp.version, release.version, 'The version in use')
  check(ytDlp.leadingArgs?.[0]?.startsWith(folder), `It runs ${String(ytDlp.leadingArgs)}`)
  await selfTest(await open().prepare())
  console.log(`DEVICE-INFO yt-dlp ${release.version} came from GitHub`)

  await open().usePrevious()
  same((await open().prepare()).ytDlp.version, '2000.1.1', 'After going back')
})

test('uses the newest preview of yt-dlp from GitHub, or refuses it, and goes back', async () => {
  const folder = `${engine.folders().files}/preview-test-${Date.now()}`
  const open = () => new EngineStore(folder, '2000.1.1')
  const release = await latestRelease(previewOf(YT_DLP), askThroughServer)
  const problem = await open()
    .install(release, selfTest)
    .then(
      () => '',
      (error: Error) => error.message,
    )
  // A preview of today can have a fault. Then the version before stays in use.
  const expected = problem ? '2000.1.1' : release.version
  same((await open().prepare()).ytDlp.version, expected, 'The version in use')
  console.log(`DEVICE-INFO yt-dlp preview ${release.version}: ${problem || 'works'}`)

  await open().useStable()
  same((await open().prepare()).ytDlp.version, '2000.1.1', 'After going back')
})

for (const quality of [
  { kind: 'compatible' },
  { kind: 'best', container: 'mkv' },
  { kind: 'audio', format: 'm4a' },
  { kind: 'audio', format: 'mp3', level: 'normal' },
  { kind: 'audio', format: 'opus' },
  { kind: 'audio', format: 'aac' },
  { kind: 'audio', format: 'flac' },
  { kind: 'audio', format: 'wav' },
] satisfies QualityChoice[]) {
  test(`saves a video in Downloads: ${JSON.stringify(quality)}`, async () => {
    const started = await start()
    const { client } = started
    const reply = await client.readDetails(LINK)
    check(reply.status === 'ok', JSON.stringify(reply))
    same(reply.video.title, 'Local: clip')
    const { end, jobId } = await download(started, quality)
    const event = await end()
    check(event.type === 'finished', JSON.stringify(event))
    const { address, name } = savedFile(event.file)
    check(/^Local clip \[localvid_01\].*\.(mp4|mkv|m4a|mp3|opus|flac|wav)$/.test(name), name)
    same(event.notes, [], 'What did not work')
    same(await engine.savedBytes(address), event.bytes, 'The size of the saved file')
    same((await client.getHistory()).length, 1, 'The length of the history')
    const left = (await engine.list(engine.folders().work)).filter((it) => it.startsWith('.grab'))
    same(left, [], 'What is left in the work folder')
    check(jobId, 'No job')
  })
}

for (const quality of [{ kind: 'compatible' }, { kind: 'audio' }] satisfies QualityChoice[]) {
  test(`saves a video in the form of TikTok: ${JSON.stringify(quality)}`, async () => {
    const { client } = await start({ isTikTok: true })
    const videoId = 'tiktok:7300000000000000001'
    const reply = await client.readDetails(
      'https://www.tiktok.com/@maker/video/7300000000000000001',
    )
    check(reply.status === 'ok', JSON.stringify(reply))
    same(reply.video.id, videoId, 'The name of the video')
    const events: DownloadEvent[] = []
    client.onDownloadEvent((event) => void events.push(event))
    const started = await client.startDownload({ videoId, quality })
    check(started.ok, JSON.stringify(started))
    await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
    const event = events.find(({ type }) => type !== 'progress')
    check(event?.type === 'finished', JSON.stringify(event))
    const { name } = savedFile(event.file)
    const ending = quality.kind === 'audio' ? 'm4a' : 'mp4'
    check(name.includes('[7300000000000000001]') && name.endsWith(`.${ending}`), name)
  })
}

test('saves subtitles beside the video, under the same name', async () => {
  const { client } = await start()
  const reply = await client.readDetails(LINK)
  check(reply.status === 'ok', JSON.stringify(reply))
  const [english] = reply.video.subtitles
  check(english, 'The clip has no subtitles')
  const events: DownloadEvent[] = []
  client.onDownloadEvent((event) => void events.push(event))
  const job = await client.startDownload({
    videoId: 'localvid_01',
    quality: { kind: 'compatible' },
    subtitles: { languages: [english.id], embed: false },
  })
  check(job.ok, JSON.stringify(job))
  await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 90_000)
  const event = events.find(({ type }) => type !== 'progress')
  check(event?.type === 'finished', JSON.stringify(event))
  same(event.subtitles?.place, 'beside')
  same(event.subtitles?.missing, [])
})

test('stops, keeps the files and goes on from them', async () => {
  const started = await start()
  const { client, backend } = started
  await client.readDetails(LINK)
  await control('stalls=1')
  const first = await download(started, { kind: 'compatible' })
  const requests = async () => (await fetch(`${SERVER}/requests`)).text()
  await until(async () => (await requests()).includes('.mp4'), 'The first request')
  await until(async () => {
    const [folder] = (await engine.list(engine.folders().work)).filter((it) => /^\.grab/.test(it))
    if (!folder) return false
    const names = await engine.list(`${engine.folders().work}/${folder}`)
    return names.some((name) => name.endsWith('.part'))
  }, 'The first partial file')
  await backend.running.cancel()
  same((await first.end()).type, 'cancelled', 'The end')
  same(await engine.listPrograms(), [], 'What still runs')
  same((await client.getUnfinished()).length, 1, 'The unfinished downloads')

  await control('')
  const second = await download(started, { kind: 'compatible' })
  same((await second.end()).type, 'finished', 'The end')
  same(await client.getUnfinished(), [], 'The unfinished downloads')
})

test('keeps settings, the queue and the sign-in where they are safe', async () => {
  const { client } = await start()
  same((await client.getSettings()).saveFolder, 'Download/Grabmux', 'The save folder')
  await client.setSettings({
    theme: 'dark',
    defaultQuality: { kind: 'resolution', resolution: 720 },
  })
  const settings = await client.getSettings()
  same([settings.theme, settings.defaultQuality], ['dark', { kind: 'resolution', resolution: 720 }])
  await client.setSettings({ theme: 'system' })
  const { queue } = await client.addLinksToQueue({
    links: ['https://youtu.be/aqz-KE-bpKQ', 'https://youtu.be/aqz-KE-bpKQ'],
  })
  same(queue.items.length, 1, 'The length of the queue')

  const file = `${engine.folders().files}/secret-test`
  await engine.writeSecret(file, 'secret-value ä')
  same(await engine.readSecret(file), 'secret-value ä', 'The secret')
  check(!(await engine.readText(file)).includes('secret-value'), 'It is not encrypted')
  await engine.remove(file)
})

test('writes names of files that Android accepts', async () => {
  const { client } = await start()
  const long =
    '\u0648\u06cc\u0688\u06cc\u0648 \u{1F468}\u200D\u{1F469}\u200D\u{1F467} a/b:c*? '.repeat(30)
  const file = `${engine.folders().files}/test-info.json`
  await engine.writeText(file, JSON.stringify({ ...videoInfo(SERVER), title: long }), false)
  const reply = await client.readDetails(LINK)
  check(reply.status === 'ok', JSON.stringify(reply))
  const events: DownloadEvent[] = []
  client.onDownloadEvent((event) => void events.push(event))
  await client.startDownload({ videoId: 'localvid_01', quality: { kind: 'audio' } })
  await until(() => events.some(({ type }) => type !== 'progress'), 'The end', 60_000)
  const event = events.at(-1)!
  check(event.type === 'finished', JSON.stringify(event))
  const { address, name } = savedFile(event.file)
  check(name.includes('[localvid_01]') && !/[/:*?]/.test(name), name)
  same(await engine.savedBytes(address), event.bytes, 'The size')
})
