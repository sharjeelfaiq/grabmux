import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest'
import { Backend } from '../../src/main/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '../../src/main/database/settings'
import type { Programs } from '../../src/main/engines/store'
import type { DownloadEvent } from '../../src/shared/api'
import { ffmpeg, serveLocalVideo, type LocalVideo } from './local-video'

let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-cancel-'))
  local = await serveLocalVideo(join(root, 'server'))
})
afterAll(() => {
  local.server.close()
  local.server.closeAllConnections()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

/** Command lines of programs that still mention this test's folder. */
const leftRunning = () =>
  execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `Get-CimInstance Win32_Process -Filter "Name!='powershell.exe'" | Where-Object { $_.CommandLine -like '*${basename(root)}*' } | ForEach-Object { $_.CommandLine }`,
  ])
    .toString()
    .trim()

async function startAndCancel(
  name: string,
  programs: Programs,
  step: string,
  keepPartialFiles: boolean,
) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    programs: () => Promise.resolve(programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    openFile: () => Promise.resolve(''),
    showInFolder: () => undefined,
    readClipboard: () => Promise.resolve(''),
    pickFolder: () => Promise.resolve(null),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  onTestFinished(() => backend.stopEverything())
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const started = await backend['download:start']({
    videoId: 'localvid_01',
    quality: { kind: 'best' },
  })
  if (!started.ok) throw new Error(started.message)

  const reached = () =>
    events.some(
      (event) =>
        event.type === 'progress' &&
        event.progress.step === step &&
        // The percentage is null while the audio size is unknown.
        (step === 'merging' || event.progress.percent !== 0),
    )
  const end = Date.now() + 30_000
  while (!reached()) {
    if (Date.now() > end) throw new Error(`Never reached ${step}: ${JSON.stringify(events.at(-1))}`)
    await new Promise((done) => setTimeout(done, 25))
  }

  const before = Date.now()
  await backend['download:cancel']({ jobId: started.jobId, keepPartialFiles })
  expect(Date.now() - before).toBeLessThan(2000)
  expect(events.at(-1)).toEqual({ type: 'cancelled', jobId: started.jobId })
  expect(backend.isDownloading).toBe(false)
  expect(leftRunning()).toBe('')
  return saveFolder
}

it('cancels while downloading and deletes the partial files', async () => {
  local.stalls = true
  const saveFolder = await startAndCancel('downloading', local.programs, 'video', false)
  local.stalls = false
  expect(readdirSync(saveFolder)).toEqual([])
})

it('cancels while merging and keeps the partial files', async () => {
  // Stands in for yt-dlp and starts a real FFmpeg that would run for a minute.
  const script = join(root, 'slow-merge.mjs')
  writeFileSync(
    script,
    `import { spawn } from 'node:child_process'
     import { writeFileSync } from 'node:fs'
     if (process.argv.includes('--dump-single-json')) console.log(${JSON.stringify(local.infoJson)})
     else {
       writeFileSync('video.f243.webm', 'video')
       spawn(${JSON.stringify(ffmpeg)}, ['-v', 'error', '-re', '-f', 'lavfi', '-i', 'testsrc=duration=60',
         '-metadata', 'title=' + ${JSON.stringify(root)}, 'video.temp.mkv'], { stdio: 'ignore' })
       setTimeout(() => console.log('@step {"status":"started","postprocessor":"Merger"}'), 500)
       setInterval(() => {}, 1000)
     }`,
  )
  const programs: Programs = {
    ...local.programs,
    ytDlp: { path: process.execPath, version: 'test', leadingArgs: [script] },
  }
  const saveFolder = await startAndCancel('merging', programs, 'merging', true)
  const [workFolder = ''] = readdirSync(saveFolder)
  expect(readdirSync(join(saveFolder, workFolder))).toContain('video.f243.webm')
})
