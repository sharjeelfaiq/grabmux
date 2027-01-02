// Helpers for tests that use the real app on the running emulator as a person does: they touch what
// is on the screen and read what Android shows. The video comes from video-server.mjs, never from YouTube.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const APP = 'app.grabmux.dev'
export const LINK = 'https://youtu.be/localvid_01'
/** The button beside the bar, which only the main pages have. */
export const MAIN_PAGE = 'Paste'
export const results = join(import.meta.dirname, '../../test-results')
const pictures = join(results, 'pictures')
mkdirSync(pictures, { recursive: true })

// Android has stopped answering when one command takes this long.
export const adb = (...args) =>
  execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64e6, timeout: 120_000 })
export const shell = (command) => adb('shell', command)
/**
 * What a command on the phone answers, byte by byte. Only for commands that change nothing, because it asks a second time if
 * the phone does not answer. The log of the test says so.
 */
export function readBytes(command) {
  const read = () =>
    execFileSync('adb', ['exec-out', command], { maxBuffer: 64e6, timeout: 60_000 })
  try {
    return read()
  } catch (error) {
    if (error.code !== 'ETIMEDOUT') throw error
    console.log(`     The phone did not answer to "${command}"`)
    return read()
  }
}
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
export const api = Number(shell('getprop ro.build.version.sdk'))
/** Android 16 got a sign in the status bar for what runs, but not with its first version. */
export const hasSigns = Number(shell('getprop ro.build.version.sdk_full')) >= 36.1

/** The animations of Android. The emulator starts without them. */
export function setMotion(isOn) {
  for (const kind of ['window_animation', 'transition_animation', 'animator_duration']) {
    shell(`settings put global ${kind}_scale ${isOn ? 1 : 0}`)
  }
}

/** The points of the screen, each as red, green, blue and one more. */
export function screenPoints() {
  const shot = readBytes('screencap')
  const [width, height] = [shot.readUInt32LE(0), shot.readUInt32LE(4)]
  return { width, height, points: shot.subarray(shot.length - width * height * 4) }
}
/** How many points have this colour, written as "ffc629". Left and top say as shares where to begin. */
export function pointsIn(colour, { left = 0, top = 0 } = {}) {
  const wanted = Buffer.from(colour, 'hex')
  const { width, height, points } = screenPoints()
  let count = 0
  for (let y = Math.ceil(height * top); y < height; y++) {
    for (let x = Math.ceil(width * left); x < width; x++) {
      const at = (y * width + x) * 4
      if (points.subarray(at, at + 3).equals(wanted)) count++
    }
  }
  return count
}
export const picture = (name) =>
  writeFileSync(join(pictures, `${name}.png`), readBytes('screencap -p'))

/** Everything on the screen with its words and its place. */
export function look() {
  let xml = ''
  try {
    // Otherwise a failed look would show what was there before.
    shell('rm -f /sdcard/window.xml')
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
  // Android also names what a list or panel hides, for example behind the buttons below it. So the box
  // is only what can be seen of it, and it is upside down when that is nothing.
  const areas = [{ left: 0, top: 0, right: Infinity, bottom: Infinity }]
  return [...xml.matchAll(/<node [^>]*>|<\/node>/g)].flatMap(([node]) => {
    if (node === '</node>') {
      areas.pop()
      return []
    }
    // Android writes words that have double quotes in them between single ones.
    const value = (name) => decode(new RegExp(` ${name}=(["'])([^]*?)\\1`).exec(node)?.[2] ?? '')
    const [left, top, right, bottom] = value('bounds').match(/-?\d+/g)?.map(Number) ?? []
    const area = areas.at(-1)
    const box = {
      left: Math.max(left, area.left),
      top: Math.max(top, area.top),
      right: Math.min(right, area.right),
      bottom: Math.min(bottom, area.bottom),
    }
    if (!node.endsWith('/>')) areas.push(value('class').endsWith('ScrollView') ? box : area)
    return {
      words: [value('text'), value('content-desc')].filter(Boolean),
      isOn: value('selected') === 'true' || value('checked') === 'true',
      type: value('class'),
      // The testID of the app.
      id: value('resource-id'),
      hasFocus: value('focused') === 'true',
      box,
    }
  })
}
const matches = (wanted) => (words) =>
  wanted instanceof RegExp ? wanted.test(words) : wanted === words
export const find = (wanted) => look().find(({ words }) => words.some(matches(wanted)))

const isHidden = ({ left, top, right, bottom }) => right <= left || bottom <= top
export const press = ({ left, top, right, bottom }) =>
  shell(`input tap ${(left + right) >> 1} ${(top + bottom) >> 1}`)
/**
 * Another app of the phone can crash or hang, for example Messages when the phone is full, and Android
 * then asks about it above everything. A crash of Grabmux itself stays and fails the test. Says whether it asked.
 */
export function closeOtherCrash(screen) {
  const isAsked = screen.some(({ words }) =>
    words.some((text) =>
      /^(?!Grabmux\b).+ (keeps stopping|has stopped|isn['’]t responding)$/.test(text),
    ),
  )
  const close = isAsked && screen.find(({ words }) => words.includes('Close app'))
  if (close) press(close.box)
  return Boolean(close)
}

export async function waitFor(wanted, seconds = 30) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    const screen = look()
    const found = screen.find(({ words }) => words.some(matches(wanted)))
    if (found) return found
    closeOtherCrash(screen)
    await sleep(500)
  }
  picture('not-found')
  const words = look().flatMap(({ words }) => words)
  throw new Error(`Not on the screen: ${wanted}\nThere is: ${words.join(' | ')}`)
}
export async function touch(wanted, seconds) {
  let { box } = await waitFor(wanted, seconds)
  if (isHidden(box)) {
    await scrollTo(wanted)
    ;({ box } = await waitFor(wanted, seconds))
    check(!isHidden(box), `Behind something else: ${wanted}`)
  }
  press(box)
  await sleep(600)
}
/** A part of the app, in the bar. The title of its page has the same words, stands before it and is no button. */
export async function touchPart(name) {
  const isIt = ({ words, type }) =>
    !type.endsWith('TextView') && words.some((text) => new RegExp(`^${name}(, |$)`).test(text))
  await until(() => look().some(isIt), `the part ${name}`, 30)
  press(look().findLast(isIt).box)
  await sleep(600)
}
/** A field to write in. The words above it can be the same, and a touch on them does nothing. */
export async function touchField(name, touchIt = press) {
  const isIt = ({ words, type }) => type === 'android.widget.EditText' && words.includes(name)
  await until(() => look().some(isIt), `the field ${name}`, 30)
  touchIt(look().find(isIt).box)
  await sleep(600)
}
/** Scrolls down until it is there. */
export async function scrollTo(wanted) {
  // Also when only its edge can be seen.
  const isInView = () => {
    const box = find(wanted)?.box
    return box && box.bottom - box.top > 30
  }
  for (let i = 0; i < 12 && !isInView(); i++) {
    scroll()
    // A touch while the page still moves would only stop it.
    await sleep(1500)
  }
}
export async function touchBelow(wanted) {
  await scrollTo(wanted)
  await touch(wanted, 5)
}
/** Of the screen as it is held now. "wm size" would only know the upright one. */
export const size = () => {
  const [, width, height] = / cur=(\d+)x(\d+)/.exec(shell('dumpsys window displays')).map(Number)
  return { width, height }
}
const recentTask = () =>
  shell('dumpsys activity recents').match(
    new RegExp(`Recent #\\d+: Task\\S* #(\\d+) .*[=:]${APP}\\b.*`),
  )
/** The number of the app in the list of recent ones, as long as it is there. */
export const taskId = () => recentTask()?.[1]
/** Takes it out of that list and closes its window, as the launcher does after a swipe. */
export function removeTask() {
  const task = recentTask()
  if (!task) return
  // Android 10 wants the number of the stack around it. Since Android 11 both are the same.
  shell(`am stack remove ${/ StackId=(\d+)/.exec(task[0])?.[1] ?? task[1]}`)
}
/** As a touch on its icon. */
export const open = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`)
export function scroll(way = 'down') {
  const { width, height } = size()
  const places = [Math.round(height * 0.6), Math.round(height * 0.3)]
  const [from, to] = way === 'down' ? places : places.reverse()
  shell(`input swipe ${width >> 1} ${from} ${width >> 1} ${to} 300`)
}
export const check = (is, text) => {
  if (!is) throw new Error(text)
}
/** Node would use a connection again that the server has closed while a command of adb was running. */
export const control = (query) =>
  fetch(`http://127.0.0.1:8787/control?${query}`, { headers: { connection: 'close' } })
/** Opens the whole app with a link, as a website can. */
export const openLink = (link) => {
  const address = `grabmux://open/${encodeURIComponent(link)}`
  return shell(`am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d '${address}'`)
}
/** What the share menu of another app does. */
export const share = (text) =>
  shell(
    `am start -n ${APP}/app.grabmux.engine.ShareEntry -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT '${text}'`,
  )
export const saved = () =>
  shell('ls /sdcard/Download/Grabmux 2>/dev/null || true').split(/\r?\n/).filter(Boolean)
export const notices = () => shell('dumpsys notification --noredact')
/** What Android notes about its last players. */
const players = () => shell('dumpsys audio').match(/^.*player piid:.*$/gm) ?? []
/** How often the app itself has played a sound as a notification since Android started. */
export function soundsPlayed() {
  const pid = shell(`pidof ${APP} || true`).trim()
  const lines = players()
  const own = lines.flatMap((line) => {
    const [, player, by] = /new player piid:(\d+) uid\/pid:\d+\/(\d+)/.exec(line) ?? []
    return by === pid ? player : []
  })
  return own.filter((player) => {
    const text = lines.filter((line) => line.includes(`player piid:${player} `)).join('\n')
    // What it is for may be known only after it was made.
    return /USAGE_NOTIFICATION\b/.test(text) && /\b\w+:started\b/.test(text)
  }).length
}
/** Waits until so many sounds were played. */
export async function heard(count) {
  try {
    await until(() => soundsPlayed() === count, `${count} sounds are played`, 10)
  } catch (error) {
    const modes = shell('dumpsys audio').match(/^.*ringer mode.*$/gim) ?? []
    throw new Error([error.message, ...modes, ...players().slice(-20)].join('\n'), {
      cause: error,
    })
  }
}
/** Android 14 and newer: a kind of work without a limit of hours. */
export const hasTransferJob = () =>
  /ServiceRecord\{[^}]*TransferJob/.test(shell(`dumpsys activity services ${APP}`))
export const isWorking = () =>
  /isForeground=true/.test(shell(`dumpsys activity services ${APP}`)) || hasTransferJob()
/** The alarms that Android will ring for the app. */
export const alarms = () =>
  shell('dumpsys alarm')
    .split('\n')
    .filter((line) => /#\d+: Alarm\{/.test(line) && line.includes(`${APP}}`)).length

const tests = []
let hasBegun = false
export function test(name, run) {
  if (hasBegun) throw new Error(`"${name}" stands below runTests, so it would never run`)
  tests.push({ name, run })
}

/** A test before may have refused them, and Android would ask again over the app. */
export function allowNotifications() {
  if (api >= 33) shell(`pm grant ${APP} android.permission.POST_NOTIFICATIONS`)
}
/** Holds yt-dlp as it is. Notifications are described only while nothing on them changes. */
export function freezePrograms() {
  const ids = shell('ps -A -o PID,NAME')
    .split('\n')
    .filter((line) => line.includes('libgrabmux_'))
    .map((line) => line.trim().split(/\s+/)[0])
  if (ids.length > 0) shell(`su 0 kill -STOP ${ids.join(' ')}`)
}

/** In the panel of a video. Its button also says how large the file is. */
/** For words that stand somewhere else too, like in the title of the panel. */
export async function touchButton(wanted) {
  const isIt = ({ words, type }) =>
    type === 'android.widget.Button' && words.some((text) => wanted.test(text))
  await until(() => look().some(isIt), `the button ${wanted}`, 15)
  const { box } = look().find(isIt)
  press(box)
  await sleep(600)
}
export const pressDownload = () => touchButton(/^Download(,|$)/)

/**
 * Ends the app and starts it again with what the test needs, see tests/device/index.tsx. A panel that
 * opens at once hides the first page, so such a test waits for something else.
 */
export async function restart(wants = '', first = MAIN_PAGE) {
  shell(`am force-stop ${APP}`)
  await control('')
  await start(wants, first)
}
/** The same for an app that has ended already. Android would name a forced end as the last one. */
export async function start(wants = '', first = MAIN_PAGE) {
  shell(
    `am start -W -n ${APP}/.MainActivity -a android.intent.action.VIEW -d 'grabmux://device-app${wants}'`,
  )
  await waitFor(first, 60)
}
/** As just installed, with nothing saved or waiting. The files that it saved stay on the phone. */
export async function startOver() {
  shell(`pm clear ${APP}`)
  allowNotifications()
  await restart()
  await touch('I understand')
}
/** The page Saved, from its top, without a panel. */
export async function goHome() {
  for (let i = 0; i < 6; i++) {
    const screen = look()
    if (screen.some(({ words }) => words.includes(MAIN_PAGE))) break
    // Android describes nothing while the screen changes, for example during a download. Back could leave the app then.
    if (screen.length > 0) shell('input keyevent KEYCODE_BACK')
    await sleep(1000)
  }
  // The versions before 1.2.0 have only one page. While something new is there, the bar says how much.
  const saved = /^Saved(, \d+ new)?$/
  // One look can still find nothing, and then the part would stay as it is.
  let screen = []
  await until(() => (screen = look()).some(({ words }) => words.includes(MAIN_PAGE)), 'the bar', 60)
  if (screen.some(({ words }) => words.some(matches(saved)))) await touch(saved)
  for (let i = 0; i < 4; i++) scroll('up')
  await sleep(1000)
}
/** The page with what is being saved and what waits. */
export async function openDownloads() {
  await goHome()
  // While something is saved, the bar says how far it is.
  await touch(/^Downloading(,|$)/)
}
/** Opens the menu of a video that waits or was saved, and presses something in it. */
export async function touchInMenu(title, wanted) {
  await touchBelow(typeof title === 'string' ? `More: ${title}` : title)
  await waitFor('Close')
  await touchBelow(wanted)
}
/** Opens one of the lines behind Options in the panel of a video. */
export async function openOption(wanted) {
  await touchBelow(/^Options: /)
  await touchBelow(wanted)
}
/** From there back to the panel. */
export async function closeOptions() {
  await touch('Done')
  await waitFor('Options')
  await touch('Done')
}
/** Puts the video of the open panel into the list, without starting it. */
export const addToQueue = () => touch(/^(Later: )?Add to queue$/)
/** Takes out every video that waits, also those of earlier tests. */
export async function emptyQueue() {
  await openDownloads()
  // Those that failed stand above the others.
  const heading = /^(Not saved|Next)$/
  for (let i = 0; i < 8 && find(heading); i++) {
    const screen = look()
    const next = screen.find(({ words }) => words.some(matches(heading)))
    // What was just saved stands above it and has a menu too.
    const more = screen.find(
      ({ words, box }) =>
        next &&
        box.top > next.box.top &&
        !isHidden(box) &&
        words.some(matches(/^More: (?!All waiting videos)/)),
    )
    if (more) press(more.box)
    else scroll()
    await sleep(600)
    if (more) await touch(/^Remove( all)?: /)
    await sleep(500)
  }
  check(!find(heading), 'Something is still in the queue')
}
/** Opens Settings, and one of its lines. */
export async function openSettings(line) {
  await goHome()
  await touch('Settings')
  if (line) await touchBelow(line)
}
/** The two last buttons of Android's own picker for folders. */
export async function allowFolder() {
  const use = /^(use this folder|allow access to[^]*)$/i
  if (find(use)) await touch(use)
  else {
    // Android 10 does not always describe this wide button at the bottom.
    const { width, height } = size()
    shell(`input tap ${width >> 1} ${Math.round(height * 0.92)}`)
    await sleep(1000)
  }
  await touch(/^allow$/i, 20)
}
/** Makes Grabmux save in a folder inside Download from now on. */
export async function saveToFolder(name) {
  await openSettings(/^Save to/)
  await touch('Change folder')
  await sleep(2500)
  // Newer versions begin above it, and Android 10 in the folder that was chosen last, which is empty.
  const isEmpty = 'No items'
  // On a busy computer, one look at the screen can take half a minute.
  await until(() => [name, 'Download', isEmpty].some(find), 'the folders in the picker', 90)
  if (find(isEmpty)) {
    await touch(/^show roots$/i)
    await touch('Downloads')
  } else if (!find(name)) await touch('Download')
  await touch(name, 20)
  picture(`folder-${name.toLowerCase()}`)
  await allowFolder()
  await waitFor(new RegExp(`${name}$`), 20)
}
/** Shows the panel of the clip, ready to choose. */
export async function showClip() {
  await goHome()
  openLink(LINK)
  // Only the panel has this choice.
  await waitStill('Audio only', 60)
}
/**
 * Waits for something in a panel that comes up from the bottom. A touch while the panel still moves
 * would hit what is below it, for example the button that closes the panel.
 */
export async function waitStill(wanted, seconds) {
  let last
  let { box } = await waitFor(wanted, seconds)
  const isStill = () => {
    last = box
    box = find(wanted)?.box
    return box && last && box.top === last.top && box.left === last.left
  }
  // On a busy computer, one look at the screen can take half a minute.
  await until(isStill, `${wanted} stands still`, 90)
}
export async function until(is, text, seconds = 60) {
  const end = Date.now() + seconds * 1000
  while (Date.now() < end) {
    if (await is()) return
    await sleep(500)
  }
  picture('too-late')
  throw new Error(`It did not happen: ${text}`)
}

/** Android sometimes answers "failed to clear the 'main' log" while other programs write into it. */
export async function clearLog(triesLeft = 5) {
  try {
    adb('logcat', '-c')
  } catch (error) {
    if (triesLeft === 1) throw error
    await sleep(1000)
    await clearLog(triesLeft - 1)
  }
}

/** Android sometimes ends the answer early with an error, too. */
export async function readLog(triesLeft = 5) {
  try {
    return adb('logcat', '-d')
  } catch (error) {
    if (triesLeft === 1) throw error
    await sleep(1000)
    return readLog(triesLeft - 1)
  }
}

/** Runs what was given to test(), one after the other. A test returns why it does not suit this phone. */
export async function runTests(title) {
  hasBegun = true
  const server = spawn('node', [join(import.meta.dirname, 'video-server.mjs')], { stdio: 'ignore' })
  await clearLog()
  let failed = 0
  try {
    await sleep(1000)
    for (const { name, run } of tests) {
      const start = Date.now()
      try {
        const reason = await run()
        console.log(
          reason ? `not here: ${name}. ${reason}` : `ok   ${name} (${Date.now() - start} ms)`,
        )
      } catch (error) {
        failed++
        console.log(`FAIL ${name}\n${error.message}`)
        picture(`${title}-failed-${failed}`)
        // A later test may empty the log.
        writeFileSync(join(results, `${title}-failed-${failed}.txt`), await readLog())
        // So that the next test does not find the notifications over the app or a slow video.
        shell('cmd statusbar collapse')
        shell(`am start -n ${APP}/.MainActivity`)
        await control('').catch(() => {})
      }
    }
  } finally {
    server.kill()
    const log = await readLog()
    writeFileSync(join(results, `${title}-logcat.txt`), log)
    const crashes = log
      // A test makes this one. Emptying the log is not enough, because Android can keep it.
      .replace(/^.*Process: app\.grabmux.*\n.*shell-induced crash/gm, '')
      .split('\n')
      .filter((line) =>
        /Process: app\.grabmux|ANR in app\.grabmux|ReactNativeJS.*(Error|Warning)/.test(line),
      )
    if (crashes.length > 0) {
      failed++
      console.log(`FAIL the log has errors\n${crashes.slice(0, 20).join('\n')}`)
    }
  }
  console.log(`Android API ${api}: ${title}: ${tests.length} tests, ${failed} failed`)
  process.exitCode = failed ? 1 : 0
}
