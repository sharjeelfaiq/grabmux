// Uses the real app on the running emulator as a person does: it touches what is on the screen
// and reads what Android shows. The video comes from video-server.mjs, never from YouTube.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const APP = 'app.grabmux.dev'
const LINK = 'https://youtu.be/localvid_01'
const results = join(import.meta.dirname, '../../test-results')
const pictures = join(results, 'pictures')
mkdirSync(pictures, { recursive: true })

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6 })
const shell = (command) => adb('shell', command)
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const api = Number(shell('getprop ro.build.version.sdk'))

const picture = (name) =>
  writeFileSync(
    join(pictures, `${name}.png`),
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64e6 }),
  )

/** Everything on the screen with its words and its place. */
function look() {
  let xml = ''
  try {
    shell('uiautomator dump /sdcard/window.xml')
    xml = shell('cat /sdcard/window.xml')
  } catch {
    // The screen was changing. The next look finds it.
  }
  const decode = (text) =>
    text
      .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
  return [...xml.matchAll(/<node [^>]*>/g)].map(([node]) => {
    const value = (name) => decode(new RegExp(` ${name}="([^"]*)"`).exec(node)?.[1] ?? '')
    const [left, top, right, bottom] = value('bounds').match(/\d+/g)?.map(Number) ?? []
    return {
      words: [value('text'), value('content-desc')].filter(Boolean),
      isOn: value('selected') === 'true' || value('checked') === 'true',
      type: value('class'),
      box: { left, top, right, bottom },
    }
  })
}
const matches = (wanted) => (words) =>
  wanted instanceof RegExp ? wanted.test(words) : wanted === words
const find = (wanted) => look().find(({ words }) => words.some(matches(wanted)))

async function waitFor(wanted, seconds = 30) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    const found = find(wanted)
    if (found) return found
    await sleep(500)
  }
  picture('not-found')
  const words = look().flatMap(({ words }) => words)
  throw new Error(`Not on the screen: ${wanted}\nThere is: ${words.join(' | ')}`)
}
async function touch(wanted, seconds) {
  const { box } = await waitFor(wanted, seconds)
  shell(`input tap ${(box.left + box.right) >> 1} ${(box.top + box.bottom) >> 1}`)
  await sleep(600)
}
/** Scrolls down until it is there. */
async function touchBelow(wanted) {
  for (let i = 0; i < 12 && !find(wanted); i++) scroll()
  await touch(wanted, 5)
}
const size = () => {
  const [, width, height] = /(\d+)x(\d+)/
    .exec(shell('wm size').trim().split('\n').at(-1))
    .map(Number)
  return { width, height }
}
/** As a touch on its icon. */
const open = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`)
function scroll() {
  const { width, height } = size()
  shell(
    `input swipe ${width >> 1} ${Math.round(height * 0.6)} ${width >> 1} ${Math.round(height * 0.3)} 300`,
  )
}
const check = (is, text) => {
  if (!is) throw new Error(text)
}
const control = (query) => fetch(`http://127.0.0.1:8787/control?${query}`)
const share = (text) =>
  shell(
    `am start -W -n ${APP}/.MainActivity -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '${text}'`,
  )
const saved = () =>
  shell('ls /sdcard/Download/Grabmux 2>/dev/null || true').split(/\r?\n/).filter(Boolean)
const notices = () => shell('dumpsys notification --noredact')
const isWorking = () => /isForeground=true/.test(shell(`dumpsys activity services ${APP}`))

const tests = []
const test = (name, run) => tests.push({ name, run })

test('opens on its first page and shows the notice about permission', async () => {
  shell(`pm clear ${APP}`)
  shell('rm -rf /sdcard/Download/Grabmux')
  await control('')
  shell(`am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d grabmux://device-app`)
  await waitFor('Save a YouTube video or Short to this phone', 60)
  picture('start')
  await touch('I understand')
  check(!find('I understand'), 'The notice is still there')
})

test('takes a link from the share menu of another app', async () => {
  share(`Look at this ${LINK}?si=abc`)
  await waitFor('Local: clip', 60)
  await waitFor(/^Plays anywhere/)
  picture('video')
})

test('asks for notifications once, saves the video and opens it', async () => {
  const before = saved().length
  await touch('Download')
  // The menu has the same word. The button is the lower of the two only on small screens.
  if (api >= 33)
    await touch('Allow', 10).catch(async () => {
      await pressDownload()
      await touch('Allow', 10)
    })
  else if (!find('Downloading') && !find('Saved and checked')) await pressDownload()
  await waitFor('Saved and checked', 90)
  picture('saved')
  check(saved().length === before + 1, `In the folder: ${saved().join(', ')}`)
})
async function pressDownload() {
  const buttons = look().filter(
    ({ words, type }) => words.includes('Download') && /Button|View/.test(type),
  )
  const widest = buttons.sort((a, b) => b.box.right - b.box.left - (a.box.right - a.box.left))[0]
  check(widest, 'No Download button')
  shell(
    `input tap ${(widest.box.left + widest.box.right) >> 1} ${(widest.box.top + widest.box.bottom) >> 1}`,
  )
  await sleep(600)
}

test('goes on behind other apps with the screen off, and tells when it ends', async () => {
  const before = saved().length
  await touch('Save another video')
  await control('slow=1')
  share(LINK)
  await waitFor('Local: clip', 60)
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  picture('downloading')
  check(isWorking(), 'There is no foreground service')
  shell('input keyevent KEYCODE_HOME')
  shell('input keyevent KEYCODE_SLEEP')
  await sleep(4000)
  check(isWorking(), 'The service has ended behind other apps')
  check(/Local: clip/.test(notices()), 'There is no notification with the progress')
  const end = Date.now() + 120_000
  while (saved().length === before && Date.now() < end) await sleep(1000)
  check(saved().length === before + 1, 'It did not end behind other apps')
  await sleep(1500)
  check(!isWorking(), 'The service is still there after the end')
  const shown = notices()
  check(/ended/.test(shown), 'There is no notification about the end')
  writeFileSync(join(results, 'notifications.txt'), shown)
  shell('input keyevent KEYCODE_WAKEUP')
  shell('wm dismiss-keyguard')
  await control('')
})

test('goes on after the app was swiped away, and shows the result when it is opened again', async () => {
  const before = saved().length
  open()
  await touch('Save another video', 20)
  await control('slow=1')
  share(LINK)
  await waitFor('Local: clip', 60)
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  shell('input keyevent KEYCODE_APP_SWITCH')
  await sleep(2500)
  picture('recent-apps')
  const { width, height } = size()
  shell(`input swipe ${width >> 1} ${height >> 1} ${width >> 1} 50 150`)
  await sleep(2000)
  check(isWorking(), 'The download ended when the app was swiped away')
  const end = Date.now() + 120_000
  while (saved().length === before && Date.now() < end) await sleep(1000)
  check(saved().length === before + 1, 'The video was not saved')
  await control('')
  open()
  await waitFor('Saved and checked', 30)
})

test('is stopped from its notification', async () => {
  open()
  await touch('Save another video', 20)
  await control('slow=1')
  share(LINK)
  await waitFor('Local: clip', 60)
  await pressDownload()
  await waitFor(/^\d+%$/, 30)
  shell('cmd statusbar expand-notifications')
  await sleep(1500)
  picture('notification')
  await touch(/^cancel$/i, 15)
  shell('cmd statusbar collapse')
  const end = Date.now() + 30_000
  while (isWorking() && Date.now() < end) await sleep(500)
  check(!isWorking(), 'The download goes on')
  await control('')
})

test('starts quickly', async () => {
  const times = []
  for (let i = 0; i < 5; i++) {
    shell(`am force-stop ${APP}`)
    await sleep(1000)
    const answer = shell(`am start -W -n ${APP}/.MainActivity`)
    times.push(Number(/TotalTime: (\d+)/.exec(answer)?.[1]))
  }
  console.log(`     First picture after ${times.join(', ')} ms`)
  await waitFor('YouTube link', 20)
  const memory = /TOTAL PSS:\s+(\d+)|TOTAL\s+(\d+)/.exec(shell(`dumpsys meminfo ${APP}`))
  console.log(`     Memory: ${Math.round(Number(memory?.[1] ?? memory?.[2]) / 1024)} MB`)
})

test('has every page, in light and dark, with large letters and sideways', async () => {
  shell(`am start -n ${APP}/.MainActivity`)
  const visit = async (name) => {
    for (const page of ['Queue', 'History', 'Settings', 'Download']) {
      await touch(new RegExp(`^${page}( \\(\\d+\\))?$`), 20)
      picture(`${name}-${page.toLowerCase()}`)
    }
  }
  await visit('light')
  shell('cmd uimode night yes')
  await sleep(1500)
  await visit('dark')
  shell('cmd uimode night no')
  shell('settings put system font_scale 1.3')
  await sleep(2500)
  await visit('large')
  shell('settings put system font_scale 1.0')
  shell('settings put system accelerometer_rotation 0')
  shell('settings put system user_rotation 1')
  await sleep(2500)
  await visit('sideways')
  shell('settings put system user_rotation 0')
  await sleep(1500)
})

test('shows About and a licence, and goes back with the Back button', async () => {
  await touch('Settings')
  await touchBelow('About and licences')
  await waitFor(/^Python 3/)
  picture('about')
  await touchBelow('Read the Python licence')
  await waitFor('Copy all')
  picture('licence')
  for (const wanted of ['Included programs', 'Save folder', 'YouTube link']) {
    shell('input keyevent KEYCODE_BACK')
    await waitFor(wanted, 10)
  }
})

test('opens Android’s own folder picker and keeps Downloads when nothing is chosen', async () => {
  await touch('Settings')
  await touch('Change folder')
  await sleep(2500)
  picture('folder-picker')
  check(!find('Default quality'), 'The picker did not open')
  for (let i = 0; i < 6 && !find('Default quality'); i++) {
    shell('input keyevent KEYCODE_BACK')
    await sleep(1000)
  }
  await waitFor('Downloads/Grabmux', 10)
})

test('keeps the history after Android has ended the app', async () => {
  shell(`am force-stop ${APP}`)
  shell(`am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d grabmux://device-app`)
  await touch(/^History$/, 60)
  await waitFor(/^Open file: Local: clip/, 20)
  picture('history-after-restart')
})

// ---- Run them

const server = spawn('node', [join(import.meta.dirname, 'video-server.mjs')], { stdio: 'ignore' })
adb('logcat', '-c')
let failed = 0
try {
  await sleep(1000)
  for (const { name, run } of tests) {
    const start = Date.now()
    try {
      await run()
      console.log(`ok   ${name} (${Date.now() - start} ms)`)
    } catch (error) {
      failed++
      console.log(`FAIL ${name}\n${error.message}`)
      picture(`failed-${failed}`)
    }
  }
} finally {
  server.kill()
  const log = adb('logcat', '-d')
  writeFileSync(join(results, 'app-logcat.txt'), log)
  const crashes = log
    .split('\n')
    .filter((line) =>
      /FATAL EXCEPTION|ANR in app\.grabmux|ReactNativeJS.*(Error|Warning)/.test(line),
    )
  if (crashes.length > 0) {
    failed++
    console.log(`FAIL the log has errors\n${crashes.slice(0, 20).join('\n')}`)
  }
}
console.log(`Android API ${api}: ${tests.length} tests, ${failed} failed`)
process.exitCode = failed ? 1 : 0
