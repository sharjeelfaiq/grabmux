// Practises updates of the app on the running emulator, with content like that of a person. It starts
// from the published versions in dist/earlier, which android-checks.yml builds from their source, or
// from this version while there is none. The new one is this version with a higher number.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { migrations } from '../../../shared/src/backend/database/migrations.ts'
import { fillRows } from '../../../shared/tests/made-up-content.ts'
import {
  APP,
  MAIN_PAGE,
  adb,
  allowNotifications,
  check,
  clearLog,
  control,
  find,
  goHome,
  openDownloads,
  picture,
  pressDownload,
  restart,
  runTests,
  saved,
  scroll,
  shell,
  showClip,
  sleep,
  test,
  touch,
  touchBelow,
  until,
  waitFor,
} from './phone.mjs'

const dist = join(import.meta.dirname, '../../dist')
const here = mkdtempSync(join(tmpdir(), 'grabmux-updates-'))
const files = `/data/data/${APP}/files`
const latest = migrations.at(-1).version
const PLACES = { saveFolder: 'Download/Grabmux', workFolder: '/not-there/.grabmux-1' }

const asRoot = (command) => shell(`su 0 sh -c '${command}'`)
const endApp = () => shell(`am force-stop ${APP}`)
const install = (file) => adb('install', '-r', join(dist, file))
const version = () => /versionName=(\S+)/.exec(shell(`dumpsys package ${APP}`))?.[1]

/** The same functions as in the app, for the content that both apps use in their tests. */
const adapt = (database) => ({
  exec: (sql) => database.exec(sql),
  prepare: (sql) => {
    const statement = database.prepare(sql)
    const first = (row) => Object.values(row)[0]
    return {
      run: (...values) => statement.run(...values),
      pluck: () => ({
        get: () => first(statement.get()),
        all: () => statement.all().map(first),
      }),
    }
  },
})

/** Brings the database here, with what is still in its log. */
function readDatabase(name = 'grabmux.db') {
  const target = join(here, `${Date.now()}.db`)
  for (const end of ['', '-wal']) {
    const path = `${files}/${name}${end}`
    if (asRoot(`[ -f ${path} ] && echo yes || true`).trim() !== 'yes') continue
    const content = execFileSync('adb', ['exec-out', `su 0 cat ${path}`], { maxBuffer: 64e6 })
    writeFileSync(target + end, content)
  }
  return new DatabaseSync(target)
}
/** Puts a database into the app, in the file that the app made, so that the app may still use it. */
function writeDatabase(change, database) {
  endApp()
  database ??= readDatabase()
  change(database)
  database.exec('PRAGMA wal_checkpoint(TRUNCATE); PRAGMA journal_mode = DELETE')
  const path = database.location()
  database.close()
  adb('push', path, '/data/local/tmp/grabmux.db')
  asRoot(`rm -f ${files}/grabmux.db-wal ${files}/grabmux.db-shm`)
  asRoot(`cat /data/local/tmp/grabmux.db > ${files}/grabmux.db`)
}
const rows = (database, sql) =>
  database
    .prepare(sql)
    .all()
    .map((row) => Object.values(row)[0])
const versionOf = (database) => rows(database, 'PRAGMA user_version')[0]
const TITLES = ['SELECT title FROM downloads', 'SELECT title FROM queue_items']
const titles = (database) => TITLES.map((sql) => rows(database, sql).sort().join(', ')).join(' + ')

/** A database as the very first version made it, with content. */
function oldDatabase() {
  const database = new DatabaseSync(join(here, `old-${Date.now()}.db`))
  database.exec(`${migrations[0].sql}; PRAGMA user_version = 1`)
  fillRows(adapt(database), PLACES)
  // Large enough that a full phone has no room for a copy.
  database.prepare('INSERT INTO settings VALUES (?, ?)').run('padding', 'x'.repeat(12_000_000))
  return database
}
const startNormally = () => shell(`am start -n ${APP}/.MainActivity`)
const scrollTo = (wanted) =>
  until(async () => {
    if (find(wanted)) return true
    scroll()
  }, `on the page: ${wanted}`)
/** Looks for it on the page Saved, also while the app still starts. */
const seeBelow = async (wanted) => {
  await waitFor(MAIN_PAGE, 60)
  await goHome()
  await scrollTo(wanted)
}
async function expectOldContent() {
  await seeBelow(/^Title of aaa/)
  endApp()
  const database = readDatabase()
  check(versionOf(database) === latest, `The database has version ${versionOf(database)}`)
  const found = titles(database)
  const wanted = titles(oldDatabase())
  check(found === wanted, `There is ${found}, not ${wanted}`)
}

const earlier = join(dist, 'earlier')
const published = existsSync(earlier)
  ? readdirSync(earlier).filter((name) => /\.apk$/.test(name))
  : []
const starts =
  published.length > 0
    ? published.map((name) => join('earlier', name))
    : ['grabmux-test-emulator.apk']
for (const start of starts) {
  test(`an update from ${basename(start, '.apk')} keeps everything, and its download goes on`, async () => {
    adb('uninstall', APP)
    shell('rm -rf /sdcard/Download/Grabmux')
    install(start)
    // One look for the question of Android can come too early, and it then hides the app.
    allowNotifications()
    const before = version()
    await clearLog()
    await restart('?signin')
    check(adb('logcat', '-d').includes('MADE-UP SIGN-IN: saved'), 'There is no sign-in')
    await touch('I understand')
    // A download that stops in the middle.
    await showClip()
    await control('stalls=1')
    await pressDownload()
    await waitFor(/^\d+%$/, 60)
    await sleep(2000)
    endApp()
    writeDatabase((database) => fillRows(adapt(database), PLACES))
    const wanted = titles(readDatabase())

    install('grabmux-test-next.apk')
    check(version() === '99.0.0' && before !== '99.0.0', `${before} became ${version()}`)
    await clearLog()
    await restart('?signin')
    check(adb('logcat', '-d').includes('MADE-UP SIGN-IN: still there'), 'The sign-in is lost')
    await openDownloads()
    await scrollTo(/Title of ddd/)
    await seeBelow(/^Title of aaa/)
    picture('updated-history')
    await openDownloads()
    await touchBelow(/^Unfinished downloads/)
    await touchBelow('Continue: Local: clip')
    await waitFor('Saved and checked', 120)
    picture('updated-download')
    check(saved().length === 1, `In the folder: ${saved().join(', ')}`)
    endApp()
    const database = readDatabase()
    const found = titles(database)
    check(found === `Local: clip, ${wanted}`, `There is ${found}, not ${wanted}`)
    check(versionOf(database) === latest, `The database has version ${versionOf(database)}`)
  })
}

test('brings the oldest database up to date and keeps a copy of it', async () => {
  writeDatabase(() => undefined, oldDatabase())
  startNormally()
  await expectOldContent()
  const copy = readDatabase('grabmux-before-update-1.db')
  check(versionOf(copy) === 1, 'The copy has another version')
  check(titles(copy) === titles(oldDatabase()), 'The copy is not complete')
})

test('loses nothing when it is ended again and again while it starts', async () => {
  writeDatabase(() => undefined, oldDatabase())
  for (const ms of [100, 300, 500, 700, 900, 1200, 1600]) {
    startNormally()
    await sleep(ms)
    endApp()
  }
  startNormally()
  await expectOldContent()
})

test('says that the database is from a newer version, and changes nothing', async () => {
  writeDatabase((database) => database.exec(`PRAGMA user_version = ${latest + 100}`))
  const sum = () => asRoot(`sha256sum ${files}/grabmux.db`).split(' ')[0]
  const before = sum()
  startNormally()
  await waitFor(/newer version of Grabmux saved your settings/, 60)
  picture('newer-database')
  endApp()
  check(sum() === before, 'The database was changed')
  writeDatabase((database) => database.exec(`PRAGMA user_version = ${latest}`))
  startNormally()
  await expectOldContent()
})

test('goes back to the good copy when the history is damaged', async () => {
  const file = `${files}/grabmux.db`
  const copy = `${files}/grabmux-good-1.db`
  writeDatabase((database) =>
    database
      .prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)')
      .run('goodCopyAt', String(Date.now() - 86_400_000)),
  )
  const before = titles(readDatabase())
  asRoot(`cp -a ${file} ${copy} && restorecon ${copy}`)
  // Zeros in the middle of the file, as after a sudden end.
  asRoot(`dd if=/dev/zero of=${file} bs=4096 seek=1 count=20 conv=notrunc 2>/dev/null`)
  startNormally()
  await waitFor(/your history and settings is damaged/, 60)
  picture('damaged-history')
  await touch(/^Use the copy from/)
  await waitFor(MAIN_PAGE, 60)
  endApp()
  check(titles(readDatabase()) === before, 'The copy is not complete')
  const kept = asRoot(`ls ${files}`)
  check(kept.includes('grabmux-damaged.db'), `The damaged file is gone: ${kept}`)
})

/** The app makes one before it changes the database of an earlier version. It was there if there was room. */
const COPY = `${files}/grabmux-before-update-*`
const hasCopy = () => asRoot(`ls ${COPY} 2>/dev/null || true`).trim() !== ''

/** Starts the app on a full phone. False if Android has made room for the copy meanwhile. */
async function isFullPhoneExplained() {
  const filler = '/data/local/tmp/grabmux-filler'
  writeDatabase(() => undefined, oldDatabase())
  // The app deletes the copy of an earlier test first, and that would be room enough for a new one.
  asRoot(`rm -f ${COPY}`)
  // Android itself makes room when there is none, by emptying the caches of apps. So nothing is left in them.
  shell('pm trim-caches 999G')
  const free = () => Number(/\s(\d+)\s+\d+%/.exec(shell('df -k /data'))?.[1])
  shell(`fallocate -l ${(free() - 1_000_000) * 1024} ${filler}0`)
  // Too little for the copy, but enough for Android to describe the screen in a file later.
  shell(`fallocate -l 5000000 ${filler}-screen`)
  // Leaves nothing. The error at the end of each file is expected.
  let fillers = 0
  const fill = (bytes) =>
    shell(`dd if=/dev/zero of=${filler}${++fillers} bs=${bytes} 2>/dev/null; true`)
  try {
    fill(1048576)
    // A start while Android still makes room would find enough for the copy.
    for (let looks = 0, full = 0; looks < 40 && full < 6; looks++) {
      full = free() < 2000 ? full + 1 : 0
      fill(4096)
      await sleep(1000)
    }
    const before = free()
    startNormally()
    const after = free()
    for (const end = Date.now() + 25_000; Date.now() < end; await sleep(1000)) fill(4096)
    shell(`rm -f ${filler}-screen`)
    try {
      await waitFor(/Not enough space to update/, 30)
    } catch (error) {
      console.log(`     Free: ${before} KB before the start, ${after} KB after it`)
      // An app that opens without a copy has a fault.
      if (hasCopy()) return false
      throw error
    }
    picture('full-phone')
    return true
  } finally {
    shell(`rm -f ${filler}-screen`)
    for (let i = 0; i <= fillers; i++) shell(`rm -f ${filler}${i}`)
  }
}

test('explains a full phone, and goes on when there is room', async () => {
  let tries = 1
  while (!(await isFullPhoneExplained())) check(++tries <= 3, 'Android made room each time')
  endApp()
  check(titles(readDatabase()) === titles(oldDatabase()), 'The database was changed')
  startNormally()
  await expectOldContent()
})

await runTests('updates')
