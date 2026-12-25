// Measures the speed targets in docs/speed.md. Run `npm run pack` first, then:
//   npm run measure start      how soon the window can be used
//   npm run measure download   whether a large 4K download from this PC freezes it
//   npm run measure details    reads three real videos at 20 Mbps at most, with the
//                              sign-in in .dev/youtube-cookies.txt if there is one
// Without `npm run pack`:
//   npm run measure kept       reads 20 real videos with and without the kept player of YouTube, see
//                              measure-details.ts. A number after it is another number of videos
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { _electron } from '@playwright/test'
import type { GrabmuxApi } from '../../shared/src/api.ts'
import { ffmpeg, serveLocalVideo } from '../tests/engine/local-video.ts'
import { answerPicker, startSlowProxy, watchForFreezes } from './app-driver.ts'

const project = join(import.meta.dirname, '..')
const packaged = join(project, 'dist/win-unpacked/Grabmux.exe')
const cookies = join(project, '.dev/youtube-cookies.txt')
const VIDEOS = ['aqz-KE-bpKQ', 'jNQXAC9IVRw', 'r3pMh2SqmUA']

const root = mkdtempSync(join(tmpdir(), 'grabmux-measure-'))
let profiles = 0
const newProfile = () => join(root, `profile-${++profiles}`)
const seconds = (from: number) => ((performance.now() - from) / 1000).toFixed(1)
const say = (name: string, value: string) => console.log(`${name.padEnd(44)} ${value}`)

/** Starts Grabmux and waits until its link field can be used. */
async function open(options: { env?: Record<string, string>; built?: boolean; exe?: string } = {}) {
  const app = await _electron.launch({
    ...(options.built ? {} : { executablePath: options.exe ?? packaged }),
    args: [...(options.built ? [project] : []), `--user-data-dir=${newProfile()}`],
    env: { ...(process.env as Record<string, string>), ...options.env },
  })
  const page = await app.firstWindow()
  await page.getByLabel('YouTube link').fill('')
  await page.getByRole('button', { name: 'Change folder' }).waitFor()
  return { app, page }
}

async function measureStart(): Promise<void> {
  for (let run = 1; run <= 10; run++) {
    const start = performance.now()
    const { app } = await open()
    say(`Window usable, start ${run}`, `${seconds(start)} s`)
    await app.close()
  }
  // Windows checks new program files the first time they run, as after installing.
  const copy = join(root, 'new-copy')
  cpSync(dirname(packaged), copy, { recursive: true })
  const first = performance.now()
  const { app } = await open({ exe: join(copy, basename(packaged)) })
  say('Window usable, first start of a new copy', `${seconds(first)} s`)
  await app.close()
}

async function measureDetails(): Promise<void> {
  const proxy = await startSlowProxy()
  const { app, page } = await open({ env: { HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url } })
  try {
    if (existsSync(cookies)) {
      await answerPicker(app, cookies)
      const { isAdded } = await page.evaluate(() =>
        (window as unknown as { grabmux: GrabmuxApi }).grabmux.addSession(),
      )
      say('Uses a YouTube sign-in', isAdded ? 'yes' : 'no')
    }
    for (const id of VIDEOS) {
      const before = proxy.traffic.bytes
      const start = performance.now()
      await page.getByLabel('YouTube link').fill(`https://www.youtube.com/watch?v=${id}`)
      const ready = page.getByRole('radio', { name: /Best quality/ })
      const failed = page.getByRole('alert')
      await ready.or(failed).first().waitFor({ timeout: 60_000 })
      const megabytes = ((proxy.traffic.bytes - before) / 1e6).toFixed(1)
      const result = (await failed.count()) ? `FAILED: ${await failed.innerText()}` : 'shown'
      say(`Details of ${id}`, `${seconds(start)} s, ${megabytes} MB, ${result}`)
      await page.getByLabel('YouTube link').fill('')
      if (result !== 'shown') break
    }
  } finally {
    await app.close()
    proxy.server.closeAllConnections()
    proxy.server.close()
  }
}

/** About 1 GB of real 4K video, made by repeating four seconds of noisy picture. */
function make4K(folder: string) {
  const run = (args: string[]) => execFileSync(ffmpeg, ['-v', 'error', '-y', ...args])
  const short = join(folder, 'short.mp4')
  const picture = 'testsrc2=size=3840x2160:rate=30:duration=4,noise=alls=40:allf=t'
  run(['-f', 'lavfi', '-i', picture, '-c:v', 'libopenh264', '-b:v', '80M', short])
  const video = join(folder, 'large.mp4')
  run(['-stream_loop', '9', '-i', short, '-c', 'copy', video])
  const sound = join(folder, 'large.m4a')
  run(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=40', '-c:a', 'aac', sound])
  return { duration: 40, bytes: statSync(video).size }
}

async function measureLargeDownload(): Promise<void> {
  const served = join(root, 'server')
  const saved = join(root, 'saved')
  mkdirSync(served)
  mkdirSync(saved)
  const { duration, bytes } = make4K(served)
  const local = await serveLocalVideo(served, (info) => {
    const [aac, , h264] = info['formats'] as Record<string, unknown>[]
    const large = (format: object, file: string) => ({
      ...format,
      url: String((format as { url: string }).url).replace(/[^/]+$/, file),
    })
    info['duration'] = duration
    info['formats'] = [
      large(aac!, 'large.m4a'),
      { ...large(h264!, 'large.mp4'), width: 3840, height: 2160, fps: 30 },
    ]
  })
  const env = { GRABMUX_TEST_PROGRAMS: JSON.stringify(local.programs) }
  const { app, page } = await open({ built: true, env })
  try {
    await answerPicker(app, saved)
    await page.getByRole('button', { name: 'Change folder' }).click()
    await page.getByLabel('YouTube link').fill('https://youtu.be/localvid_01')
    await page.getByRole('radio', { name: /Best quality/ }).waitFor({ timeout: 60_000 })
    const pauses = await watchForFreezes(app, page)
    const start = performance.now()
    await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
    const worst = new Map<string, { backend: number; page: number; click: number }>()
    const menu = page.getByRole('navigation')
    for (let isDone = false; !isDone;) {
      isDone = (await page.getByText('Saved and checked').count()) > 0
      const failed = page.getByRole('alert')
      if (await failed.count()) throw new Error(await failed.innerText())
      const [current] = await page.locator('[aria-current=step]').allInnerTexts()
      const step = isDone ? 'end' : (current ?? 'start')
      // Opening another page and coming back shows that the window still reacts.
      const clicked = performance.now()
      await menu.getByRole('button', { name: 'Settings' }).click()
      await page.getByRole('heading', { name: 'Settings' }).waitFor()
      const click = Math.round(performance.now() - clicked)
      await menu.getByRole('button', { name: 'Download' }).click()
      const now = { ...(await pauses()), click }
      const old = worst.get(step) ?? { backend: 0, page: 0, click: 0 }
      worst.set(step, {
        backend: Math.max(old.backend, now.backend),
        page: Math.max(old.page, now.page),
        click: Math.max(old.click, now.click),
      })
    }
    say('4K download, merge and check', `${seconds(start)} s for ${Math.round(bytes / 1e6)} MB`)
    for (const [step, { backend, page, click }] of worst) {
      say(`Longest pause, ${step}`, `backend ${backend} ms, page ${page} ms, click ${click} ms`)
    }
  } finally {
    await app.close()
    local.server.closeAllConnections()
    local.server.close()
  }
}

/** Uses the app's own code, so it needs the program that can read it. */
function measureKept(): void {
  const script = join(import.meta.dirname, 'run-script.mjs')
  const args = [script, 'measure-details.ts', ...process.argv.slice(3)]
  execFileSync(process.execPath, args, { stdio: 'inherit' })
}

try {
  const parts = {
    kept: measureKept,
    start: measureStart,
    download: measureLargeDownload,
    details: measureDetails,
  }
  const part = parts[process.argv[2] as keyof typeof parts]
  if (!part) throw new Error('Choose what to measure: start, download, details or kept')
  await part()
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
