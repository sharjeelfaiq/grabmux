// The acceptance test of GM-044. It drives the installed Grabmux on a PC without
// developer tools and writes the results to its own folder. `npm run test-kit` packs it.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { cpus, release, tmpdir, totalmem, version } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import { selfTest, SelfTestError } from '../src/main/engines/self-test'
import { EngineStore } from '../src/main/engines/store'
import type { GrabmuxApi } from '../src/shared/api'
import { FAILURES } from '../src/shared/failures'
import { answerPicker, startSlowProxy, watchForFreezes } from './app-driver'

const VIDEOS = {
  fourK: 'o77I18xl4H0',
  fullHd: 'QRqY_20ti9A',
  short: '4e0DFvy2MyQ',
  compatible: 'hzqD4xcbEuE',
  // yt-dlp's own tests name this one as private.
  private: 'yZIXLfi8CZQ',
  long: 'aqz-KE-bpKQ',
}
const MINUTE = 60_000

const kit = join(import.meta.dirname, '..')
const results = join(kit, 'results.txt')
const cookies = join(kit, 'youtube-cookies.txt')
const installed = join(process.env['LOCALAPPDATA'] ?? '', 'Programs', 'grabmux', 'Grabmux.exe')
const exe = process.argv[2] ?? installed
const engines = join(dirname(exe), 'resources', 'engines')
const root = mkdtempSync(join(tmpdir(), 'grabmux-acceptance-'))
const saved = join(root, 'videos')

type App = { app: ElectronApplication; page: Page }
type Proxy = Awaited<ReturnType<typeof startSlowProxy>>

/** YouTube asked to stop. Going on would only make that worse. */
class StoppedByYouTube extends Error {}

function write(line: string): void {
  console.log(line)
  appendFileSync(results, `${line}\r\n`)
}
const secondsSince = (from: number) => (performance.now() - from) / 1000
const messageOf = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).split('\n')[0]

let failures = 0
async function check(name: string, run: () => Promise<string>): Promise<void> {
  try {
    write(`PASS  ${name}: ${await run()}`)
  } catch (error) {
    failures++
    write(`FAIL  ${name}: ${messageOf(error)}`)
    if (error instanceof StoppedByYouTube) throw error
  }
}

function describePc(): void {
  const isFound = (tool: string) => {
    try {
      execFileSync('where.exe', [tool], { stdio: 'ignore' })
      return true
    } catch {
      return false
    }
  }
  const tools = ['node', 'git', 'python', 'yt-dlp', 'ffmpeg', 'deno'].filter(isFound)
  write(`Windows: ${version()} (${release()})`)
  write(`PC: ${cpus()[0]?.model.trim()}, ${Math.round(totalmem() / 2 ** 30)} GB of memory`)
  write(`Developer tools found: ${tools.join(', ') || 'none'}`)
}

async function open(profile: string, env: Record<string, string> = {}): Promise<App> {
  const app = await _electron.launch({
    executablePath: exe,
    args: [`--user-data-dir=${join(root, profile)}`],
    env: { ...(process.env as Record<string, string>), ...env },
  })
  const page = await app.firstWindow()
  await page.getByLabel('YouTube link').fill('')
  await page.getByRole('button', { name: 'Change folder' }).waitFor()
  return { app, page }
}

async function measureStarts(): Promise<string> {
  const times: number[] = []
  for (let run = 0; run < 10; run++) {
    const start = performance.now()
    const { app } = await open('starts')
    times.push(secondsSince(start))
    await app.close()
  }
  const text = times.map((time) => time.toFixed(1)).join(', ')
  if (Math.max(...times) > 3) throw new Error(`Slower than 3 s: ${text} s`)
  return `${text} s`
}

/** Offers a real program with a valid checksum that is not yt-dlp. */
async function breakEngine(): Promise<string> {
  const store = new EngineStore({ bundled: engines, data: join(root, 'engines') })
  const before = (await store.prepare()).ytDlp
  const content = readFileSync(
    join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32/where.exe'),
  )
  const broken = {
    version: '2099.01.01',
    url: 'https://localhost/yt-dlp.exe',
    bytes: content.length,
    sha256: createHash('sha256').update(content).digest('hex'),
  }
  const refused = await store
    .install('yt-dlp', broken, () => Promise.resolve(new Response(content)), selfTest)
    .then(
      () => false,
      (error: unknown) => error instanceof SelfTestError,
    )
  if (!refused) throw new Error('The broken update was not refused by the self-test')
  const after = await store.prepare()
  if (after.ytDlp.path !== before.path) throw new Error('Another version is in use now')
  await selfTest(after)
  return `the broken update was refused, and ${before.version} still works`
}

/** Pastes a link and returns the seconds until its details, or the title of the failure. */
async function read({ page }: App, id: string): Promise<number | string> {
  const start = performance.now()
  await page.getByLabel('YouTube link').fill(`https://www.youtube.com/watch?v=${id}`)
  const ready = page.getByRole('radio', { name: /Best quality/ })
  const failed = page.getByRole('alert')
  await ready
    .or(failed)
    .first()
    .waitFor({ timeout: 2 * MINUTE })
  return (await failed.count()) ? await failed.innerText() : secondsSince(start)
}

const detailTimes: number[] = []
async function readOrFail(window: App, id: string): Promise<void> {
  let result = await read(window, id)
  if (typeof result === 'string' && result.includes(FAILURES['bot-check'].title)) {
    result = await signIn(window, id)
  }
  if (typeof result === 'number') return void detailTimes.push(result)
  const isStop = [FAILURES['bot-check'].title, FAILURES['rate-limit'].title].some((title) =>
    String(result).includes(title),
  )
  throw isStop ? new StoppedByYouTube(result) : new Error(result)
}

let isSignedIn = false
/** Uses the sign-in only if its owner put it in this folder, and only once. */
async function signIn(window: App, id: string): Promise<number | string> {
  if (isSignedIn || !existsSync(cookies)) return FAILURES['bot-check'].title
  isSignedIn = true
  await answerPicker(window.app, cookies)
  const reply = await window.page.evaluate(() =>
    (window as unknown as { grabmux: GrabmuxApi }).grabmux.addSession(),
  )
  write(`NOTE  YouTube's bot check appeared. The sign-in was ${reply.isAdded ? '' : 'not '}added.`)
  await window.page.getByLabel('YouTube link').fill('')
  return read(window, id)
}

interface Stream {
  codec_type: string
  codec_name: string
  width?: number
  height?: number
}

/** Downloads one video and returns its path and streams. */
async function save(window: App, id: string, choose: (page: Page) => Promise<void>) {
  const { page } = window
  await readOrFail(window, id)
  await choose(page)
  const before = readdirSync(saved)
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  const done = page.getByText('Saved and checked')
  const failed = page.getByRole('alert')
  await done
    .or(failed)
    .first()
    .waitFor({ timeout: 30 * MINUTE })
  if (await failed.count()) throw new Error(await failed.innerText())
  const added = readdirSync(saved).filter((name) => !before.includes(name))
  if (added.length !== 1) throw new Error(`Expected one new file, found ${added.length}`)
  const file = join(saved, added[0]!)
  const args = ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height']
  const output = execFileSync(join(engines, 'ffmpeg/ffprobe.exe'), [...args, '-of', 'json', file])
  const { streams } = JSON.parse(output.toString()) as { streams: Stream[] }
  const video = streams.find((stream) => stream.codec_type === 'video')
  const audio = streams.find((stream) => stream.codec_type === 'audio')
  if (!video || !audio) throw new Error('The file has no picture or no sound')
  const size = `${video.width}x${video.height}`
  return { file, size, text: `${size}, ${video.codec_name} and ${audio.codec_name}` }
}

/** Goes back to an empty link field, also after a check that failed. */
async function startAgain({ page }: App): Promise<void> {
  const back = page.getByRole('button', { name: /^(Save another video|Back to the video)$/ })
  if (await back.count()) await back.click()
  await page.getByLabel('YouTube link').fill('')
}
const best = (page: Page) => page.getByRole('radio', { name: /Best quality/ }).check()

async function save4K(window: App, proxy: Proxy): Promise<string> {
  const pauses = await watchForFreezes(window.app, window.page)
  let first = { bytes: 0, time: 0 }
  let last = first
  const now = () => ({ bytes: proxy.traffic.bytes, time: performance.now() })
  const timer = setInterval(() => {
    if (proxy.traffic.bytes > last.bytes) last = now()
  }, 100)
  try {
    const { size, text } = await save(window, VIDEOS.fourK, async (page) => {
      await best(page)
      await pauses()
      first = last = now()
    })
    if (size !== '3840x2160') throw new Error(`It is ${text}`)
    const { backend, page } = await pauses()
    const mbps = ((last.bytes - first.bytes) * 8) / 1000 / (last.time - first.time)
    write(`INFO  Connection during the 4K download, limited to 20 Mbps: ${mbps.toFixed(1)} Mbps`)
    write(`INFO  Longest pause during the 4K download: page ${page} ms, backend ${backend} ms`)
    return text
  } finally {
    clearInterval(timer)
  }
}

async function save1080(window: App): Promise<string> {
  const { size, text } = await save(window, VIDEOS.fullHd, async (page) => {
    await page.getByRole('radio', { name: /Choose a resolution/ }).check()
    await page.getByLabel('Resolution', { exact: true }).selectOption('1080')
  })
  if (size !== '1920x1080') throw new Error(`It is ${text}`)
  return text
}

async function saveShort(window: App): Promise<string> {
  const { size, text } = await save(window, VIDEOS.short, best)
  if (size !== '1080x1920') throw new Error(`It is ${text}`)
  return text
}

async function readPrivate(window: App): Promise<string> {
  const before = readdirSync(saved)
  const result = await read(window, VIDEOS.private)
  const { title } = FAILURES.private
  if (typeof result === 'number' || !result.includes(title)) {
    throw new Error(`Grabmux said: ${result}`)
  }
  if (readdirSync(saved).length !== before.length) throw new Error('It left a file')
  return `Grabmux said "${title}" and left no files`
}

const isRunning = (name: string) =>
  execFileSync('tasklist', ['/FI', `IMAGENAME eq ${name}`, '/NH'])
    .toString()
    .includes(name)

async function cancel(window: App): Promise<string> {
  const { page } = window
  await readOrFail(window, VIDEOS.long)
  await best(page)
  const before = readdirSync(saved)
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await page.getByText(/per second/).waitFor({ timeout: 2 * MINUTE })
  await sleep(3000)
  if (!isRunning('yt-dlp.exe')) throw new Error('No download was running')
  await page.getByRole('button', { name: 'Cancel download' }).click()
  const start = performance.now()
  await page.getByRole('button', { name: 'Stop and delete files' }).click()
  await page.getByRole('status').filter({ hasText: 'stopped' }).waitFor({ timeout: MINUTE })
  const seconds = secondsSince(start)
  if (isRunning('yt-dlp.exe')) throw new Error('yt-dlp is still running')
  if (readdirSync(saved).length !== before.length) throw new Error('It left files')
  if (seconds > 2) throw new Error(`It took ${seconds.toFixed(1)} s`)
  return `stopped in ${seconds.toFixed(1)} s and left no files`
}

/** Opens the MP4 with Windows' own choice of player. Only a person can judge the result. */
async function play(window: App): Promise<string> {
  const { file, text } = await save(window, VIDEOS.compatible, (page) =>
    page.getByRole('radio', { name: /Plays anywhere/ }).check(),
  )
  if (!file.endsWith('.mp4') || !text.includes('h264 and aac')) throw new Error(`It is ${text}`)
  await window.page.getByRole('button', { name: 'Open file' }).click()
  const input = createInterface({ input: process.stdin, output: process.stdout })
  console.log('\nA video opens now. Look and listen.')
  let answer = ''
  while (!/^[yn]$/i.test(answer)) {
    answer = (await input.question('Does it play with picture and sound? Type Y or N: ')).trim()
  }
  input.close()
  if (/n/i.test(answer)) throw new Error(`The person at the PC said it did not play (${text})`)
  return `it played in the default player, ${text}`
}

async function testWithYouTube(): Promise<void> {
  const proxy = await startSlowProxy()
  const window = await open('main', { HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url })
  try {
    mkdirSync(saved)
    await answerPicker(window.app, saved)
    await window.page.getByRole('button', { name: 'Change folder' }).click()
    await check('4K video saves at 2160p with sound', () => save4K(window, proxy))
    await startAgain(window)
    await check('1080p choice saves at 1080p', () => save1080(window))
    await startAgain(window)
    await check('Vertical Short saves at full resolution', () => saveShort(window))
    await startAgain(window)
    await check('Private video shows the right message', () => readPrivate(window))
    await startAgain(window)
    await check('Cancel stops within 2 seconds', () => cancel(window))
    await startAgain(window)
    await check('Plays anywhere opens in the default player', () => play(window))
    const times = detailTimes.map((time) => time.toFixed(1)).join(', ')
    write(`INFO  Video details, at 20 Mbps at most (target 10 s): ${times} s`)
  } finally {
    if (isSignedIn) {
      await window.page
        .evaluate(() => (window as unknown as { grabmux: GrabmuxApi }).grabmux.deleteSession())
        .catch(() => undefined)
    }
    await window.app.close()
    proxy.server.closeAllConnections()
    proxy.server.close()
  }
}

writeFileSync(results, `Grabmux acceptance test, ${new Date().toISOString()}\r\n`)
try {
  if (!existsSync(exe)) throw new Error('Grabmux is not installed. Do step 2 first.')
  describePc()
  await check('Window is usable within 3 seconds', measureStarts)
  await check('A broken engine update rolls back', breakEngine)
  await testWithYouTube()
} catch (error) {
  failures++
  write(`STOP  ${messageOf(error)}`)
} finally {
  const logs = join(root, 'main', 'logs')
  if (failures && existsSync(logs)) cpSync(logs, join(kit, 'logs'), { recursive: true })
  write(
    failures ? `Finished. Checks that did not pass: ${failures}.` : 'Finished. Everything passed.',
  )
  try {
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 })
  } catch {
    write(`NOTE  Close the video player, then delete this folder: ${root}`)
  }
}
process.exitCode = failures ? 1 : 0
