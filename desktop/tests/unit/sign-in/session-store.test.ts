import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import { SessionStore } from '@shared/backend/sign-in/session-store'
import { Sessions } from '@shared/backend/sign-in/sessions'
import { encryptedFiles } from '../../../src/main/app/encrypted-files'
import { failureMessage } from '../../../../shared/src/facts/problems/failures'
import { testOptions } from '../../engine/backend-options'
import { sample } from '../samples'

const cookies = (value: string) =>
  `# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1900000000\tLOGIN_INFO\t${value}\n`
// Reversing the text is enough to show that the saved file is not the plain one.
const flip = (text: string) => [...text].reverse().join('')
const encryption = {
  encrypt: (text: string) => Promise.resolve(Buffer.from(flip(text))),
  decrypt: (data: Buffer) => Promise.resolve(flip(data.toString())),
}

let root: string
let folder: string
let file: string
let sessions: Sessions
let session: SessionStore
let isLocked: boolean
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-sign-in-'))
  folder = join(root, 'youtube-session')
  file = join(root, 'cookies.txt')
  writeFileSync(file, cookies('secret-value'))
  sessions = new Sessions(root, encryptedFiles(encryption))
  session = sessions.of('youtube')
  isLocked = false
})
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

const inUse = () => session.use((copy) => Promise.resolve(copy && readFileSync(copy, 'utf8')))

/** A backend with a stand-in for yt-dlp that runs the given script. */
function createBackend(script: string, picked: string | null = file) {
  const fake = join(root, 'fake.mjs')
  const seen = join(root, 'seen.txt')
  writeFileSync(
    fake,
    `import { readFileSync, writeFileSync } from 'node:fs'
     const at = process.argv.indexOf('--cookies')
     const cookieFile = at > 0 ? process.argv[at + 1] : undefined
     writeFileSync(${JSON.stringify(seen)}, cookieFile ? readFileSync(cookieFile, 'utf8') : 'signed out')
     ${script}`,
  )
  const program = { path: process.execPath, version: '1' }
  const ytDlp = { ...program, leadingArgs: [fake] }
  const backend = new Backend({
    ...testOptions,
    sessions,
    pickSessionFile: () =>
      Promise.resolve(
        picked === null
          ? null
          : {
              path: picked,
              name: 'cookies.txt',
              delete: () => Promise.resolve(!isLocked && (rmSync(picked), true)),
              byHand: 'Delete it there.',
            },
      ),
    programs: () => Promise.resolve({ ytDlp, js: program, ffmpeg: program, ffprobe: program }),
    settings: new SettingsStore(openDatabase(':memory:'), root),
    logFolder: join(root, 'logs'),
    send: () => undefined,
  })
  const read = () => backend['video:details']({ text: 'https://youtu.be/sample4k_01' })
  return { backend, read, seen: () => readFileSync(seen, 'utf8') }
}
const botCheck = `console.error(${JSON.stringify(sample('bot-check.txt'))}); process.exitCode = 1`
const works = `console.log(${JSON.stringify(sample('4k.json'))})`
const logs = () =>
  readdirSync(join(root, 'logs')).map((name) => readFileSync(join(root, 'logs', name), 'utf8'))

it('uses an accepted sign-in, and keeps it encrypted and out of logs and answers', async () => {
  const { backend, read, seen } = createBackend(
    `${works}
     console.error('WARNING: skipping cookie file entry due to invalid length: "secret-value"')`,
  )
  const added = await backend['session:add']({ site: 'youtube' })
  expect(added).toEqual({
    saved: ['youtube'],
    isAdded: true,
    problem: null,
    file: 'cookies.txt',
  })
  expect(readFileSync(join(folder, 'session.bin'), 'utf8')).not.toContain('secret-value')

  const reply = await read()
  expect(reply.status).toBe('ok')
  expect(seen()).toContain('secret-value')
  expect(JSON.stringify([added, reply])).not.toContain('secret-value')
  expect(logs().join()).toContain('--cookies')
  expect(logs().join()).not.toContain('secret-value')
  // The readable copy is gone as soon as the run is over.
  expect(readdirSync(folder)).toEqual(['session.bin'])
})

it('deletes only the file that was just added, and only when it is told to', async () => {
  const other = join(root, 'other.txt')
  writeFileSync(other, 'x')
  const { backend } = createBackend(works)
  // Nothing was chosen yet.
  expect(await backend['session:delete-file']()).toBeNull()
  await backend['session:add']({ site: 'youtube' })
  expect(existsSync(file)).toBe(true)
  isLocked = true
  expect(await backend['session:delete-file']()).toBe(
    'Grabmux could not delete "cookies.txt". Delete it there.',
  )
  isLocked = false
  // The same file, chosen again.
  await backend['session:add']({ site: 'youtube' })
  expect(await backend['session:delete-file']()).toBeNull()
  expect([existsSync(file), existsSync(other)]).toEqual([false, true])
  expect(await session.isSaved()).toBe(true)

  // One that could not be used is not offered, and an earlier one is forgotten.
  writeFileSync(file, 'something else')
  expect(await backend['session:add']({ site: 'youtube' })).not.toHaveProperty('file')
  expect(await backend['session:delete-file']()).toBeNull()
  expect(existsSync(file)).toBe(true)
})

it('works signed out when the user declines', async () => {
  const { backend, read, seen } = createBackend(botCheck, null)
  expect(await read()).toMatchObject({ failure: { kind: 'bot-check', signIn: 'none' } })
  expect(await backend['session:add']({ site: 'youtube' })).toEqual({
    saved: [],
    isAdded: false,
    problem: null,
  })
  await read()
  expect(seen()).toBe('signed out')
  expect(existsSync(folder)).toBe(false)
})

it('says so when YouTube no longer accepts the sign-in', async () => {
  const { backend, read } = createBackend(botCheck)
  await backend['session:add']({ site: 'youtube' })
  const reply = await read()
  if (reply.status !== 'failed') throw new Error('The bot check should stop this')
  expect(reply.failure).toMatchObject({ kind: 'bot-check', signIn: 'not-accepted' })
  expect(failureMessage(reply.failure)).toContain('may have expired')
})

it('needs a sign-in that may watch a video with an age limit', async () => {
  const limit = `console.error('ERROR: [youtube] sample4k_01: Sign in to confirm your age. This video may be inappropriate for some users.'); process.exitCode = 1`
  expect(await createBackend(limit, null).read()).toMatchObject({
    failure: { kind: 'age-check', signIn: 'none' },
  })
  const refused = createBackend(limit)
  await refused.backend['session:add']({ site: 'youtube' })
  expect(await refused.read()).toMatchObject({
    failure: { kind: 'age-check', signIn: 'not-accepted' },
  })
  // yt-dlp says "needs_auth" of such a video. What else needs an account stays out.
  const saying = (availability: string) =>
    `console.log(${JSON.stringify(JSON.stringify({ ...(JSON.parse(sample('4k.json')) as object), age_limit: 18, availability }))})`
  expect(await createBackend(saying('needs_auth')).read()).toMatchObject({ status: 'ok' })
  for (const [availability, kind] of [
    ['private', 'private'],
    ['subscriber_only', 'members-only'],
    ['premium_only', 'purchase'],
  ] as const) {
    expect(await createBackend(saying(availability)).read()).toMatchObject({ failure: { kind } })
  }
})

it('deletes the sign-in for good, even during a run', async () => {
  const { backend, read, seen } = createBackend(works)
  await backend['session:add']({ site: 'youtube' })
  await session.use(async (copy) => {
    writeFileSync(copy!, cookies('renewed'))
    expect(await backend['session:delete']({ site: 'youtube' })).toMatchObject({ saved: [] })
    writeFileSync(copy!, cookies('renewed'))
  })
  expect(readdirSync(folder)).toEqual([])
  await read()
  expect(seen()).toBe('signed out')
})

it('keeps cookies that YouTube renewed, but not a lost sign-in', async () => {
  await session.add(file)
  await session.use((copy) => Promise.resolve(writeFileSync(copy!, cookies('renewed'))))
  expect(await inUse()).toContain('renewed')
  await session.use((copy) => Promise.resolve(writeFileSync(copy!, '# HTTP Cookie File\n')))
  expect(await inUse()).toContain('renewed')
})

it('keeps only the cookies of youtube.com', async () => {
  const other = (domain: string) => `${domain}\tTRUE\t/\tTRUE\t1900000000\tid\tother-value\n`
  const others = ['.bank.example', '#HttpOnly_.google.com', '.notyoutube.com'].map(other).join('')
  writeFileSync(file, cookies('secret-value').replaceAll('\n', '\r\n') + others)
  expect(await session.add(file)).toBeNull()
  expect(await inUse()).toBe(cookies('secret-value'))
})

it('refuses other files without repeating what is in them', async () => {
  writeFileSync(file, cookies('secret-value').replace('.youtube.com', '.bank.example'))
  const problem = await session.add(file)
  expect(problem).toContain('no readable cookies of youtube.com')
  expect(problem).not.toContain('secret-value')
  expect(await session.add(join(root, 'missing.txt'))).toContain('could not be read')
  expect(await session.isSaved()).toBe(false)
})

it('removes readable copies left by a crash, and works without a readable sign-in', async () => {
  mkdirSync(folder)
  writeFileSync(join(folder, 'old-copy.txt'), cookies('secret-value'))
  await session.cleanUp()
  expect(readdirSync(folder)).toEqual([])
  await session.add(file)
  const broken = { ...encryption, decrypt: () => Promise.reject(new Error('other key')) }
  session = new SessionStore(folder, encryptedFiles(broken))
  expect(await inUse()).toBeUndefined()
})
