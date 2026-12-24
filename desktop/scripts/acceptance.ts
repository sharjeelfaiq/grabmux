// The acceptance test of GM-044 and GM-050. It drives the installed Grabmux on a PC without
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
  statSync,
  writeFileSync,
} from 'node:fs'
import { cpus, release, tmpdir, totalmem, version } from 'node:os'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as sleep } from 'node:timers/promises'
import { _electron, type ElectronApplication, type Page } from '@playwright/test'
import { SelfTestError } from '@shared/backend/engines/programs'
import { selfTest } from '../src/main/engines/self-test'
import { EngineStore } from '../src/main/engines/store'
import type { GrabmuxApi } from '../../shared/src/api'
import { FAILURES } from '../../shared/src/failures'
import { answerPicker, startSlowProxy, watchForFreezes } from './app-driver'

const VIDEOS = {
  fourK: 'o77I18xl4H0',
  fullHd: 'QRqY_20ti9A',
  short: '4e0DFvy2MyQ',
  compatible: 'hzqD4xcbEuE',
  // yt-dlp's own tests name this one as private.
  private: 'yZIXLfi8CZQ',
  long: 'aqz-KE-bpKQ',
  // 19 seconds, with English and German subtitles.
  subtitled: 'jNQXAC9IVRw',
}
const MINUTE = 60_000

const kit = join(import.meta.dirname, '..')
const results = join(kit, 'results.txt')
const cookies = join(kit, 'youtube-cookies.txt')
const installed = join(process.env['LOCALAPPDATA'] ?? '', 'Programs', 'grabmux', 'Grabmux.exe')
// Without installing anything: the new and the old Grabmux.exe, for a try on the developer's PC.
const [, , newExe, oldExe] = process.argv
const exe = newExe ?? installed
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

async function open(
  profile: string,
  env: Record<string, string> = {},
  executablePath = exe,
): Promise<App> {
  const app = await _electron.launch({
    executablePath,
    args: [`--user-data-dir=${join(root, profile)}`],
    env: { ...(process.env as Record<string, string>), ...env },
  })
  const page = await app.firstWindow()
  await page.getByLabel('YouTube link').fill('')
  await page.getByRole('button', { name: 'Change folder' }).waitFor()
  return { app, page }
}

const settingsOf = async ({ app, page }: App) => ({
  settings: await page.evaluate(() =>
    (window as unknown as { grabmux: GrabmuxApi }).grabmux.getSettings(),
  ),
  version: await app.evaluate(({ app }) => app.getVersion()),
})

/** Installs version 1.0, changes its settings, installs this version and compares them. */
async function upgrade(): Promise<string> {
  const install = (name: string) => {
    if (!newExe) execFileSync(join(import.meta.dirname, name), ['/S'])
  }
  install('old.exe')
  const old = await open('upgrade', {}, oldExe ?? exe)
  const folder = join(root, 'kept folder')
  mkdirSync(folder)
  await answerPicker(old.app, folder)
  await old.page.getByRole('button', { name: 'Change folder' }).click()
  await old.page.getByRole('button', { name: 'I understand' }).click()
  await old.page.getByRole('button', { name: 'I understand' }).waitFor({ state: 'detached' })
  const before = await settingsOf(old)
  await old.app.close()
  if (before.settings.saveFolder !== folder || !before.settings.noticeRead) {
    throw new Error('Version 1.0 did not save the settings')
  }

  install('new.exe')
  const now = await open('upgrade')
  const after = await settingsOf(now)
  await now.app.close()
  const text = `${before.version} to ${after.version}`
  if (before.version === after.version) throw new Error(`The version stayed ${after.version}`)
  if (JSON.stringify(after.settings) !== JSON.stringify(before.settings)) {
    throw new Error(`${text} changed the settings`)
  }
  return `${text} kept the settings`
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
  tags?: { language?: string }
  width?: number
  height?: number
}

/** Downloads one video and returns its path, streams and subtitle files. */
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
  return describeNew(before)
}

const isSubtitleFile = (name: string) => name.endsWith('.srt')

function describeNew(before: string[]) {
  const all = readdirSync(saved).filter((name) => !before.includes(name))
  const subtitleFiles = all.filter(isSubtitleFile)
  const added = all.filter((name) => !isSubtitleFile(name))
  if (added.length !== 1) throw new Error(`Expected one new file, found ${added.length}`)
  const file = join(saved, added[0]!)
  const entries = 'stream=codec_type,codec_name,width,height:stream_tags=language'
  const args = ['-v', 'error', '-show_entries', entries]
  const output = execFileSync(join(engines, 'ffmpeg/ffprobe.exe'), [...args, '-of', 'json', file])
  const { streams } = JSON.parse(output.toString()) as { streams: Stream[] }
  const video = streams.find((stream) => stream.codec_type === 'video')
  const audio = streams.find((stream) => stream.codec_type === 'audio')
  if (!video || !audio) throw new Error('The file has no picture or no sound')
  const size = `${video.width}x${video.height}`
  const inside = streams.filter((stream) => stream.codec_type === 'subtitle')
  const text = `${size}, ${video.codec_name} and ${audio.codec_name}`
  return { file, size, text, inside, subtitleFiles }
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

const chooseSubtitles = async (page: Page, place: RegExp) => {
  const group = page.getByRole('group', { name: 'Subtitles' })
  await group.getByRole('button', { name: 'Choose subtitles' }).click()
  for (const name of ['English', 'German']) {
    await group.getByRole('checkbox', { name, exact: true }).check()
  }
  await group.getByRole('radio', { name: place }).check()
}

async function saveSubtitlesBeside(window: App): Promise<string> {
  const { inside, subtitleFiles } = await save(window, VIDEOS.subtitled, async (page) => {
    await best(page)
    await chooseSubtitles(page, /beside the video/)
  })
  const texts = subtitleFiles.map((name) => readFileSync(join(saved, name), 'utf8'))
  if (texts.length !== 2 || !texts.every((text) => text.includes(' --> ')) || inside.length) {
    throw new Error(`Found ${texts.length} subtitle files and ${inside.length} inside the video`)
  }
  return 'English and German are SRT files beside the video'
}

async function saveSubtitlesInside(window: App): Promise<string> {
  const { inside, subtitleFiles } = await save(window, VIDEOS.subtitled, async (page) => {
    await page.getByRole('radio', { name: /Plays anywhere/ }).check()
    await chooseSubtitles(page, /Inside the video file/)
  })
  const languages = inside.map(({ tags }) => tags?.language).sort()
  if (languages.join() !== 'deu,eng' || subtitleFiles.length) {
    throw new Error(`Inside: ${languages.join() || 'none'}, beside: ${subtitleFiles.length}`)
  }
  return 'English and German are inside the MP4'
}

/** Adds two videos, makes the first one a private video, and runs the queue. */
async function runQueue(window: App, reopen: () => Promise<App>): Promise<string> {
  for (let count = 0; count < 2; count++) {
    await readOrFail(window, VIDEOS.subtitled)
    await window.page.getByRole('radio', { name: /Audio only/ }).check()
    await window.page.getByRole('button', { name: 'Add to queue' }).click()
    await window.page.getByText('Added to the queue').waitFor()
  }
  await window.app.close()
  // A private video cannot be added, so this one becomes private while it waits.
  const database = new DatabaseSync(join(root, 'main', 'grabmux.db'))
  database
    .prepare('UPDATE queue_items SET video_id = ? WHERE id = (SELECT min(id) FROM queue_items)')
    .run(VIDEOS.private)
  database.close()

  const { page } = await reopen()
  const before = readdirSync(saved)
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Queue/ })
    .click()
  await page.getByRole('button', { name: 'Start queue' }).click()
  const rows = page.getByRole('list', { name: 'Videos in the queue' }).getByRole('listitem')
  const ended = rows.filter({ hasText: /failed|saved and checked/ })
  await ended.nth(1).waitFor({ timeout: 5 * MINUTE })
  const [first = '', second = ''] = await rows.allInnerTexts()
  const added = readdirSync(saved).length - before.length
  if (!first.includes(FAILURES.private.title) || !second.includes('saved and checked')) {
    throw new Error(`The queue shows: ${first} / ${second}`.replace(/\s+/g, ' '))
  }
  if (added !== 1) throw new Error(`Expected one new file, found ${added}`)
  await page.getByRole('navigation').getByRole('button', { name: 'Download' }).click()
  return 'the private video failed and the next one was saved'
}

/** Ends Grabmux by force during a download, opens it again and continues. */
async function resume(window: App, proxy: Proxy, reopen: () => Promise<App>): Promise<string> {
  await readOrFail(window, VIDEOS.fullHd)
  await window.page.getByRole('radio', { name: /Choose a resolution/ }).check()
  await window.page.getByLabel('Resolution', { exact: true }).selectOption('1080')
  const before = readdirSync(saved)
  await window.page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
  await window.page.waitForFunction(
    () => Number(document.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')) >= 40,
    undefined,
    { timeout: 10 * MINUTE },
  )
  // Playwright may have started it through another program, so its own id can be wrong.
  process.kill(await window.app.evaluate(() => process.pid), 'SIGKILL')
  await sleep(3000)

  const { page } = await reopen()
  await page.getByRole('button', { name: /^Continue: / }).click()
  await page.getByRole('progressbar').waitFor({ timeout: 2 * MINUTE })
  const from = proxy.traffic.bytes
  const done = page.getByText('Saved and checked')
  const failed = page.getByRole('alert')
  await done
    .or(failed)
    .first()
    .waitFor({ timeout: 10 * MINUTE })
  if (await failed.count()) throw new Error(await failed.innerText())
  const { file, text } = describeNew(before)
  const share = (proxy.traffic.bytes - from) / statSync(file).size
  const percent = `${Math.round(share * 100)}% of the file was downloaded after the restart`
  if (share > 0.8) throw new Error(`It started again: ${percent}`)
  return `${text}, ${percent}`
}

async function useHistory({ page }: App): Promise<string> {
  const files = readdirSync(saved)
  const videos = files.filter((name) => !isSubtitleFile(name))
  await page.getByRole('navigation').getByRole('button', { name: 'History' }).click()
  const rows = page.getByRole('region', { name: 'Saved videos' }).getByRole('listitem')
  await rows.first().waitFor()
  const listed = await rows.count()
  if (listed !== videos.length) throw new Error(`${listed} listed, ${videos.length} saved`)
  if (await rows.filter({ hasText: 'Missing' }).count()) throw new Error('A file is missing')
  await page.getByRole('button', { name: 'Clear history' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear history' }).click()
  await page.getByText('No saved videos in the list').waitFor()
  if (readdirSync(saved).length !== files.length) throw new Error('Clearing it deleted files')
  return `all ${listed} videos were listed, and clearing the list deleted none`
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
  const openMain = () => open('main', { HTTPS_PROXY: proxy.url, HTTP_PROXY: proxy.url })
  let window = await openMain()
  const reopen = async () => {
    for (let attempt = 1; ; attempt++) {
      try {
        return (window = await openMain())
      } catch (error) {
        // Windows needs a moment to end the old copy. Until then a new one closes itself.
        if (attempt === 5) throw error
        await sleep(3000)
      }
    }
  }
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
    await check('Subtitles save beside the video', () => saveSubtitlesBeside(window))
    await startAgain(window)
    await check('Subtitles save inside the video', () => saveSubtitlesInside(window))
    await startAgain(window)
    await check('The queue goes on after a failure', () => runQueue(window, reopen))
    await startAgain(window)
    await check('A download continues after a crash', () => resume(window, proxy, reopen))
    await startAgain(window)
    await check('Plays anywhere opens in the default player', () => play(window))
    await check('History lists the videos and clears', () => useHistory(window))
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
  describePc()
  await check('An upgrade from version 1.0 keeps the settings', upgrade)
  if (!existsSync(exe)) throw new Error('Grabmux was not installed.')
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
