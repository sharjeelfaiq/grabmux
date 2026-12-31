// Opens the app again and again while a download keeps it alive, as somebody does who swiped it away. Now and then React
// Native drew only half of it then: the bar had no words and no yellow button (GM-590). The log does not always show
// that, so the screen decides.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  APP,
  adb,
  check,
  closeOtherCrash,
  control,
  isWorking,
  look,
  picture,
  pointsIn,
  pressDownload,
  readLog,
  removeTask,
  results,
  runTests,
  shell,
  showClip,
  sleep,
  startOver,
  taskId,
  test,
  until,
  waitFor,
} from './phone.mjs'

const HALF_MS = 45_000
/** With fewer openings, the test would say too little. */
const LEAST_OPENINGS = 20
/** After this time an opening counts as half drawn. */
const DRAWN_WITHIN_MS = 8000
/** Android may end the app now and then. Each time takes about half a minute. */
const MOST_NEW_STARTS = 3

/** The button Paste is at the right end of the bar and has at least 24,000 yellow points, on each Android of the tests. */
const isPasteThere = () => pointsIn('ffc629', { left: 2 / 3, top: 5 / 6 }) > 5000

const program = () => shell(`pidof ${APP} || true`).trim()

/** Begins as just installed with a download that takes minutes, so that the app stays alive without a window. */
async function startDownload() {
  await startOver()
  await showClip()
  await control('slow=64')
  await pressDownload()
  // The first percent comes only after a kilobyte.
  await waitFor(/^\d+%$/, 90)
  check(isWorking(), 'There is no download that keeps the app alive')
  return program()
}

/** The app with its download, how often Android ended it, and what became of the openings. */
let running
let newStarts = 0
let count = 0
let [allOpened, allWrong] = [0, 0]

/** Closes its window, opens it again as its icon does, and says whether all of the bar has come. */
async function openAgain() {
  removeTask()
  await until(() => !taskId(), 'the window of the app is closed', 20)
  await sleep(300)
  count++
  // The line in the log helps to find this opening there.
  shell(
    `log -t reopen 'Opening ${count}'; am start -n ${APP}/.MainActivity -a android.intent.action.MAIN -c android.intent.category.LAUNCHER`,
  )
  for (const end = Date.now() + DRAWN_WITHIN_MS; Date.now() < end;) {
    if (isPasteThere()) return true
    await sleep(100)
  }
  return false
}

/** Whether Android asks about another app, which makes everything behind the question darker. Closes it. */
async function wasCovered() {
  for (let i = 0; i < 5; i++) {
    const screen = look()
    if (screen.length > 0) return closeOtherCrash(screen)
    await sleep(500)
  }
  return false
}

/** Opens the app again for as long as half of the test takes, and counts. */
async function openForAWhile(name) {
  let [opened, wrong] = [0, 0]
  let end = Date.now() + HALF_MS
  while (Date.now() < end) {
    const isWhole = await openAgain()
    if (program() !== running) {
      // An app that starts anew has never been drawn half, so this one says nothing.
      check(++newStarts <= MOST_NEW_STARTS, 'Android ended the app again and again')
      const since = Date.now()
      running = await startDownload()
      end += Date.now() - since
      continue
    }
    if (!isWhole) {
      if (allWrong === 0) picture('reopen-first-wrong')
      if (await wasCovered()) continue
      if (allWrong === 0) {
        console.log(`     Opening ${count} is the first wrong one, see reopen-first-wrong`)
        writeFileSync(join(results, 'reopen-first-wrong.txt'), await readLog())
      }
      wrong++
      allWrong++
    }
    opened++
  }
  console.log(`     ${name}: ${wrong} of ${opened} openings were half drawn`)
  allOpened += opened
}

const BUSY = 'while :; do :; done'
/** Three programs that only take time from the app. They end by themselves if the connection to the phone breaks. */
const makeBusy = () =>
  shell(
    `for i in 1 2 3; do timeout 240 sh -c '${BUSY}' < /dev/null > /dev/null 2>&1 & done; sleep 1`,
  )
// The brackets keep a command from finding itself.
const busyPrograms = () => shell("pgrep -f 'whil[e] :;' || true").trim()
const endBusy = () => shell("pkill -f 'whil[e] :;' || true")

/**
 * The openings in which React Native began to draw before the app was in front. Android gives the window its size only after
 * that. So MeasuredDelegate.kt is missing or does nothing.
 */
function startedTooEarly(log) {
  const openings = log.split(/ I reopen +: Opening /).slice(1)
  const known = openings.flatMap((text) => {
    const [begun, inFront] = [
      text.search(/startSurface\(surfaceId = \d+\): Schedule/),
      text.search(/\.onHostResume\(activity\)/),
    ]
    // Android can leave out lines of a long log.
    return begun < 0 || inFront < 0 ? [] : [{ number: parseInt(text), isEarly: begun < inFront }]
  })
  check(known.length > 0, 'The log does not say when React Native began to draw')
  return known.filter(({ isEarly }) => isEarly).map(({ number }) => number)
}

test('is drawn whole each time it is opened again', async () => {
  // The usual log is too short for all openings.
  adb('logcat', '-G', '4M')
  // Nothing here touches the screen, so it could go dark.
  const setting = 'global stay_on_while_plugged_in'
  const usual = shell(`settings get ${setting}`).trim()
  shell(`settings put ${setting} 7`)
  try {
    running = await startDownload()
    await openForAWhile('A quiet phone')
    makeBusy()
    check(busyPrograms() !== '', 'The phone did not get busy')
    await openForAWhile('A busy phone')
  } finally {
    endBusy()
    await control('')
    shell(usual === 'null' ? `settings delete ${setting}` : `settings put ${setting} ${usual}`)
  }
  const log = await readLog()
  const lost = log.split('Emitting update for unallocated view').length - 1
  console.log(`     The app started anew ${newStarts} times. Lost changes in the log: ${lost}`)
  const early = startedTooEarly(log)
  console.log(`     Openings in which React Native began too early: ${early.join(', ') || 'none'}`)
  check(allWrong === 0, `${allWrong} of ${allOpened} openings were half drawn`)
  check(early.length === 0, 'React Native began before the window had its size')
  check(allOpened >= LEAST_OPENINGS, `There were only ${allOpened} openings`)
})

test('is as just installed afterwards', startOver)

await runTests('reopen')
