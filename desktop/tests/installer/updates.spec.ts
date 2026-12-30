import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import SqliteDatabase from 'better-sqlite3'
import type { GrabmuxApi } from '@shared/api'
import { migrations } from '@shared/backend/database/migrations'
import { fillRows, type Places } from '../../../shared/tests/made-up-content'
import { contentOf, expectedContent } from '../../../shared/tests/old-databases'
import { startUpdateServer } from '../update-server'
import { unfold } from '../window/screen'
import {
  answerPicker,
  chooseFolder,
  data,
  endApp,
  exe,
  install,
  NO_INTERNET,
  openApp,
  program,
  setup,
  uninstaller,
  expectNoUpdate,
  updateFrom,
  updateItself,
  wantsSignature,
} from './installed'

// Practises the update from one published version, with content like that of a user. The workflow
// installer.yml runs this once for each version on the page of releases.
const FROM = process.env['UPDATE_FROM'] ?? ''
const NEXT = '99.0.0'
test.setTimeout(600_000)
test.describe.configure({ mode: 'serial' })

const latest = migrations.at(-1)!.version
const root = mkdtempSync(join(tmpdir(), 'grabmux-update-'))
const saveFolder = join(root, 'My vidéos')
const places: Places = { saveFolder, workFolder: join(saveFolder, '.grabmux-abc123') }
const filled = join(root, 'filled')
const database = join(data, 'grabmux.db')
/** The version of the database that the published version made. */
let earlier = 0

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))
/** Every file with its content. */
const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map(({ parentPath, name }) => join(parentPath, name))
    .sort()
    .map((file) => [file, readFileSync(file, 'latin1')])
let videosBefore: ReturnType<typeof filesIn>

/** Installs the published version again, with the same content. */
async function startAgain() {
  await endApp()
  if (existsSync(program)) {
    execFileSync(uninstaller(), ['/S'])
    await expect.poll(() => existsSync(program), { timeout: 60_000 }).toBe(false)
  }
  install(FROM)
  rmSync(data, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 })
  cpSync(filled, data, { recursive: true })
}

async function expectEverything() {
  const { app, page, version } = await openApp()
  expect(version).toBe(NEXT)
  const unfinished = await unfold(page, 'Unfinished downloads')
  await expect(unfinished).toContainText('Title of fff')
  await expect(unfinished.getByRole('button', { name: /^Continue/ })).toBeEnabled()
  const { history, session } = await page.evaluate(async () => {
    const { grabmux } = window as unknown as { grabmux: GrabmuxApi }
    return { history: await grabmux.getHistory(), session: await grabmux.getSession() }
  })
  expect(history).toHaveLength(3)
  expect(session.saved).toEqual(['youtube'])
  const signIn = await app.evaluate(
    async ({ safeStorage }, file) => {
      const { readFileSync } = process.getBuiltinModule('node:fs')
      return (await safeStorage.decryptStringAsync(readFileSync(file))).result
    },
    join(data, 'youtube-session', 'session.bin'),
  )
  expect(signIn).toContain('made-up-value')
  await app.close()

  const saved = new SqliteDatabase(database, { readonly: true })
  expect(contentOf(saved)).toEqual(expectedContent(earlier, places))
  saved.close()
  expect(existsSync(join(data, `grabmux-before-update-${earlier}.db`))).toBe(earlier < latest)
  expect(filesIn(saveFolder)).toEqual(videosBefore)
}

/** Starts the app, which must only show this message and end. */
async function expectMessage(text: string, args: string[] = []): Promise<void> {
  const app = spawn(exe, args, { env: { ...process.env, ...NO_INTERNET } })
  const ended = once(app, 'exit', { signal: AbortSignal.timeout(120_000) })
  const script = join(import.meta.dirname, 'read-message.ps1')
  const options = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Text', text]
  console.log(execFileSync('powershell', options, { encoding: 'utf8' }))
  await ended
}

test(`${FROM} updates itself, and everything is still there`, async () => {
  mkdirSync(places.workFolder, { recursive: true })
  for (const id of ['aaa', 'bbb', 'ccc']) writeFileSync(join(saveFolder, `${id}.mkv`), id)
  writeFileSync(join(places.workFolder, 'video.f243.webm.part'), 'the start of a video')
  writeFileSync(join(places.workFolder, 'plan.json'), '[]')
  videosBefore = filesIn(saveFolder)

  install(FROM)
  const first = await openApp()
  expect(first.version).toBe(FROM)
  await chooseFolder(first.app, first.page, saveFolder)
  const cookies = join(root, 'cookies.txt')
  writeFileSync(
    cookies,
    '# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\tmade-up-value\n',
  )
  await answerPicker(first.app, cookies)
  const reply = await first.page.evaluate(() =>
    (window as unknown as { grabmux: GrabmuxApi }).grabmux.addSession({ site: 'youtube' }),
  )
  // Since 1.6.0 there are sign-ins for several sites, so the answer names the saved ones.
  const saved = 'isSaved' in reply ? { isSaved: true } : { saved: ['youtube'] }
  expect(reply).toMatchObject({ isAdded: true, problem: null, ...saved })
  await first.app.close()
  const old = new SqliteDatabase(database)
  earlier = old.pragma('user_version', { simple: true }) as number
  fillRows(old, places)
  // Large enough that a full drive has no room for a copy.
  old.prepare('INSERT INTO settings VALUES (?, ?)').run('padding', 'x'.repeat(3_000_000))
  old.close()
  cpSync(data, filled, { recursive: true })

  const name = `Grabmux-Setup-${NEXT}.exe`
  const server = await startUpdateServer(
    new Map([
      ['latest.yml', { data: readFileSync(join(import.meta.dirname, '../../dist/latest.yml')) }],
      [name, { data: readFileSync(setup(NEXT)) }],
    ]),
  )
  try {
    updateFrom(server.url)
    const { app, page } = await openApp()
    if (wantsSignature()) {
      await expectNoUpdate(page)
      await app.close()
      install(NEXT)
    } else {
      await updateItself(app, page, NEXT)
    }
  } finally {
    server.close()
  }
  await expectEverything()
})

test('an installer that was cut off loses nothing, and works the second time', async () => {
  await startAgain()
  const before = filesIn(data)
  const installer = spawn(setup(NEXT), ['/S'])
  const ended = once(installer, 'exit')
  await wait(4000)
  // It also complains when one of the programs that the installer started has just ended by itself.
  spawnSync('taskkill', ['/F', '/T', '/PID', String(installer.pid)])
  const [code] = (await ended) as [number | null]
  expect(code, 'The installer was finished before it was cut off').not.toBe(0)
  expect(filesIn(data)).toEqual(before)
  install(NEXT)
  await expectEverything()
})

test('a new version that is ended again and again while it starts loses nothing', async () => {
  await startAgain()
  install(NEXT)
  for (const ms of [150, 300, 450, 600, 800, 1000, 1500]) {
    spawn(exe, { env: { ...process.env, ...NO_INTERNET } })
    await wait(ms)
    await endApp()
  }
  await expectEverything()
})

test('says that the database is from a newer version, and changes nothing', async () => {
  const change = (version: number) => {
    const saved = new SqliteDatabase(database)
    saved.pragma(`user_version = ${version}`)
    saved.close()
  }
  change(latest + 100)
  const before = readFileSync(database)
  await expectMessage('newer version of Grabmux')
  expect(readFileSync(database).equals(before)).toBe(true)
  change(latest)
  await expectEverything()
})

test('explains a full drive, and goes on when there is space again', async () => {
  test.skip(earlier === latest, 'This version has the present database, so nothing is updated.')
  const disk = join(root, 'small.vhdx')
  const diskpart = (...lines: string[]) => {
    const script = join(root, 'diskpart.txt')
    writeFileSync(script, lines.join('\r\n'))
    execFileSync('diskpart', ['/s', script], { stdio: 'inherit' })
  }
  diskpart(
    `create vdisk file="${disk}" maximum=200 type=expandable`,
    `select vdisk file="${disk}"`,
    'attach vdisk',
    'create partition primary',
    'format fs=ntfs label=small quick',
    'assign letter=V',
  )
  try {
    const profile = 'V:\\grabmux'
    cpSync(filled, profile, { recursive: true })
    const before = readFileSync(join(profile, 'grabmux.db'))
    const { bavail, bsize } = statfsSync('V:\\')
    writeFileSync('V:\\filler', Buffer.alloc(bavail * bsize - 1_500_000))
    await expectMessage('Not enough space to update', [`--user-data-dir=${profile}`])
    expect(readFileSync(join(profile, 'grabmux.db')).equals(before)).toBe(true)

    rmSync('V:\\filler')
    const { app } = await openApp([`--user-data-dir=${profile}`])
    await app.close()
    const saved = new SqliteDatabase(join(profile, 'grabmux.db'), { readonly: true })
    expect(contentOf(saved)).toEqual(expectedContent(earlier, places))
    saved.close()
  } finally {
    await endApp()
    // GitHub throws the machine away, so nothing depends on this.
    try {
      diskpart(`select vdisk file="${disk}"`, 'detach vdisk')
    } catch {
      // Windows has already let go of it.
    }
  }
})
