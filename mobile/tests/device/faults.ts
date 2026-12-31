import type { DownloadEvent } from '@shared/api'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { failureKind } from '@shared/backend/downloads/failure-kind'
import { lookInside } from '@shared/backend/engines/look-inside'
import engine from '../../modules/grabmux-engine'
import { EngineStore } from '../../src/backend/engine-store'
import { DOWNLOADS } from '../../src/platform/saving'
import { videoInfo } from '../video-info'
import { download, LINK, start } from './backend'
import { check, same, startProgram, test, until } from './harness'
import { control, SERVER } from './local-video'

// Accidents that need the real programs. docs/reliability.md lists them with all others.
const best = { kind: 'best', container: 'mkv' } as const
const retries = (events: DownloadEvent[]) => [
  ...new Set(events.flatMap((e) => (e.type === 'progress' && e.progress.retry?.attempt) || [])),
]
const requests = async () =>
  JSON.parse(await (await fetch(`${SERVER}/requests`)).text()) as string[]
const workFolders = async () =>
  (await engine.list(engine.folders().work)).filter((name) => name.startsWith('.grab'))

test('goes on by itself after short drops', async () => {
  const started = await start()
  await started.client.readDetails(LINK)
  await control('drops=2')
  const { events, end } = await download(started, best)
  same((await end()).type, 'finished', 'The end')
  const all = await requests()
  same(retries(events), [1, 2], `The retries after ${all.join(', ')}`)
  const pictures = all.filter((name) => name.startsWith('/vp9.webm'))
  same(pictures.length, 3, 'The requests for the picture')
})

test('does not wait for a site that breaks off while others answer', async () => {
  // The usual waits, for both tries and both streams, take minutes.
  const started = await start({ retrySleep: '0.3' })
  const { client } = started
  await client.readDetails(LINK)
  await control('drops=1000')
  const { end } = await download(started, best)
  await end()
  const item = async () => (await client.getQueue()).items[0]
  await until(async () => (await item())?.state === 'failed', 'The failure', 60_000)
  same((await item())?.failure, 'server', 'The reason')
  const { hold, stop } = await client.getQueue()
  same([hold, stop], [null, null], 'What holds the queue')
  same((await client.getUnfinished()).length, 1, 'The unfinished downloads')

  await control('')
  const again = await download(started, best)
  same((await again.end()).type, 'finished', 'The end of the next try')
})

test('finds damage inside the partial file, says so and starts again', async () => {
  const started = await start()
  const { client, backend } = started
  await client.readDetails(LINK)
  const before = await workFolders()
  // yt-dlp asks for more each time, and Python writes only what fills 8 KB. So 9,000 would not be enough.
  await control('stalls=16000')
  const first = await download(started, best)
  let part = ''
  await until(async () => {
    const folder = (await workFolders()).find((name) => !before.includes(name))
    part = `${engine.folders().work}/${folder}/video.f243.webm.part`
    return folder && ((await engine.stat(part))?.size ?? 0) > 8000
  }, 'The partial file')
  await backend.running.cancel()
  same((await first.end()).type, 'cancelled', 'The end')

  const { python } = await engine.prepare(false)
  const damage = `import sys
with open(sys.argv[1], 'r+b') as file:
    file.seek(5000)
    file.write(bytes(2000))`
  const cwd = engine.folders().work
  const damaging = startProgram({ file: python, args: ['-c', damage, part], cwd })
  same((await damaging.finished).code, 0, 'Damaging the file')

  await control('')
  const second = await download(started, best)
  same((await second.end()).type, 'finished', 'The end')
  const reasons = second.events.flatMap(
    (e) => (e.type === 'progress' && e.progress.restarted) || [],
  )
  same(reasons.at(-1), 'damaged', 'Why it started again')
  same(await client.getUnfinished(), [], 'The unfinished downloads')
})

test('saves a complete video of which the site states a wrong length', async () => {
  const started = await start({ seconds: 5.5 })
  const { client } = started
  await client.readDetails(LINK)
  const { end } = await download(started, best)
  const event = await end()
  same(event.type, 'finished', JSON.stringify(event))
  const [saved] = await client.getHistory()
  same(Math.round(saved?.durationSeconds ?? 0), 3, 'The length in Saved')
})

test('tells a stream that is cut off from a complete one', async () => {
  const { ffprobe } = await new EngineStore().prepare()
  const { python } = await engine.prepare(false)
  const cwd = `${engine.folders().files}/look-inside-test`
  const make = `import os, sys, urllib.request
os.makedirs(sys.argv[2], exist_ok=True)
data = urllib.request.urlopen(sys.argv[1]).read()
for name, size in ('whole.webm', len(data)), ('cut.webm', len(data) * 7 // 10):
    with open(os.path.join(sys.argv[2], name), 'wb') as file:
        file.write(data[:size])`
  const making = startProgram({ file: python, args: ['-c', make, `${SERVER}/vp9.webm`, cwd] })
  same((await making.finished).code, 0, 'Making the files')
  const whole = await lookInside(ffprobe.path, [`${cwd}/whole.webm`])
  same([whole.isWhole, whole.isCutOff], [true, false], 'The complete stream')
  same(Math.round(whole.seconds), 3, 'Its length')
  const cut = await lookInside(ffprobe.path, [`${cwd}/cut.webm`])
  same([cut.isWhole, cut.isCutOff], [false, true], 'The stream that is cut off')
  await engine.remove(cwd)
})

test('names a video that could not be downloaded, after a second try', async () => {
  const programs = await new EngineStore().prepare()
  const hangs = ['-c', 'import time; time.sleep(9999)']
  // Grabmux looks once a minute. Here a minute takes a quarter of a second.
  const usual = globalThis.setInterval
  globalThis.setInterval = ((run: () => void, ms: number) =>
    usual(run, ms === 60_000 ? 250 : ms)) as typeof setInterval
  const lines: string[] = []
  try {
    const result = await downloadVideo({
      programs: { ...programs, ytDlp: { ...programs.ytDlp, leadingArgs: hangs } },
      infoJson: JSON.stringify(videoInfo(SERVER)),
      video: { id: 'localvid_01', title: 'Local: clip', durationSeconds: 3 },
      saveFolder: DOWNLOADS,
      settings: downloadSettings(best, [180]),
      log: { write: (line: string) => void lines.push(line) } as never,
    }).result
    check(result.status === 'failed', JSON.stringify(result))
    same(await failureKind(result, 'youtube'), 'stuck', 'The reason')
    await engine.remove(result.workFolder)
  } finally {
    globalThis.setInterval = usual
  }
  same(lines.filter((line) => /did nothing for a long time/.test(line)).length, 2, 'The tries')
  same(await engine.listPrograms(), [], 'What still runs')
})
