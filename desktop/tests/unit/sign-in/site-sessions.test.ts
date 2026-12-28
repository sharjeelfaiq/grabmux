import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { SESSION_SITES } from '@shared/backend/sign-in/session-sites'
import { Sessions } from '@shared/backend/sign-in/sessions'
import { failureMessage } from '@shared/facts/problems/failures'
import { SIGN_IN_SITES, type SignInSite } from '@shared/facts/sites/sites'
import { encryptedFiles } from '../../../src/main/app/encrypted-files'
import { openDatabase } from '../../../src/main/database/open-database'
import { testOptions } from '../../engine/backend-options'

// The sign-ins of the other sites. session-store.test.ts has what every sign-in does.
const flip = (text: string) => [...text].reverse().join('')
const secrets = encryptedFiles({
  encrypt: (text) => Promise.resolve(Buffer.from(flip(text))),
  decrypt: (data) => Promise.resolve(flip(data.toString())),
})
const row = (domain: string, name: string, value = 'secret') =>
  `${domain}\tTRUE\t/\tTRUE\t1900000000\t${name}\t${value}`
const cookiesOf = (site: SignInSite) =>
  SESSION_SITES[site].proof.map((name) => row(`.${SESSION_SITES[site].host}`, name, `of-${site}`))

let root: string
let file: string
let sessions: Sessions
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-sessions-'))
  file = join(root, 'cookies.txt')
  sessions = new Sessions(root, secrets)
})
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
const write = (...rows: string[]) =>
  writeFileSync(file, ['# Netscape HTTP Cookie File', ...rows, ''].join('\n'))
const plain = (site: SignInSite) =>
  sessions.of(site).use((copy) => Promise.resolve(copy && readFileSync(copy, 'utf8')))

it('keeps one sign-in for each site, and never the cookies of another one', async () => {
  // One file can have them all.
  write(
    ...SIGN_IN_SITES.flatMap(cookiesOf),
    row('.bank.example', 'id'),
    row('.fakeinstagram.com', 'x'),
  )
  for (const site of SIGN_IN_SITES) expect(await sessions.of(site).add(file)).toBeNull()
  for (const site of SIGN_IN_SITES) {
    const text = await plain(site)
    expect(text).toContain(`of-${site}`)
    for (const other of SIGN_IN_SITES) if (other !== site) expect(text).not.toContain(`of-${other}`)
    expect(text).not.toMatch(/bank|fake/)
  }
  await sessions.of('tiktok').delete()
  expect(await sessions.saved()).toEqual(SIGN_IN_SITES.filter((site) => site !== 'tiktok'))
})

it.each(SIGN_IN_SITES.filter((site) => site !== 'youtube'))(
  'refuses a file from someone who was not signed in to %s',
  async (site) => {
    write(row(`.${site}.com`, 'csrftoken'))
    expect(await sessions.of(site).add(file)).toMatch(/you were not signed in to \w+ when/)
    write(...cookiesOf('youtube'))
    expect(await sessions.of(site).add(file)).toContain(`no readable cookies of ${site}.com`)
    expect(await sessions.saved()).toEqual([])
  },
)

describe('a video of Instagram', () => {
  const LINK = 'https://www.instagram.com/reel/CKiteReel01/'
  const ASKS = 'ERROR: [Instagram] CKiteReel01: Instagram sent an empty media response.'
  const video = (availability?: string) =>
    JSON.stringify({
      id: 'CKiteReel01',
      title: 'Kites',
      duration: 3,
      availability,
      formats: [
        { format_id: '1', url: 'https://x.example/1', ext: 'mp4', vcodec: 'h264', acodec: 'aac' },
      ],
    })

  /** The site answers a guest and someone who is signed in. Each request is written down. */
  function open(guest: string, member: string) {
    const fake = join(root, 'fake.mjs')
    const seen = join(root, 'seen.txt')
    writeFileSync(
      fake,
      `import { appendFileSync, readFileSync } from 'node:fs'
       const at = process.argv.indexOf('--cookies')
       const cookies = at > 0 ? readFileSync(process.argv[at + 1], 'utf8') : ''
       appendFileSync(${JSON.stringify(seen)}, at > 0 ? 'member ' + /of-\\w+/.exec(cookies)[0] + '\\n' : 'guest\\n')
       const answer = at > 0 ? ${JSON.stringify(member)} : ${JSON.stringify(guest)}
       if (answer.startsWith('ERROR')) { console.error(answer); process.exitCode = 1 } else console.log(answer)`,
    )
    const program = { path: process.execPath, version: '1' }
    const ytDlp = { ...program, leadingArgs: [fake] }
    const backend = new Backend({
      ...testOptions,
      sessions,
      pickSessionFile: () =>
        Promise.resolve({
          path: file,
          name: 'cookies.txt',
          delete: () => Promise.resolve(true),
          byHand: '',
        }),
      programs: () => Promise.resolve({ ytDlp, js: program, ffmpeg: program, ffprobe: program }),
      settings: new SettingsStore(openDatabase(':memory:'), root),
      logFolder: join(root, 'logs'),
      send: () => undefined,
    })
    return {
      add: async () => {
        write(...cookiesOf('instagram'))
        expect(await backend['session:add']({ site: 'instagram' })).toMatchObject({ isAdded: true })
      },
      read: async (withoutSignIn = false, text = LINK) => {
        const reply = await backend['video:details']({ text, withoutSignIn })
        const asked = readFileSync(seen, 'utf8').trim().split('\n')
        rmSync(seen)
        return { asked, reply, failure: reply.status === 'failed' ? reply.failure : undefined }
      },
    }
  }

  it('is read as a guest when the site allows that, also with a saved sign-in', async () => {
    const { add, read } = open(video(), video('public'))
    await add()
    expect(await read()).toMatchObject({ asked: ['guest'], reply: { status: 'ok' } })
  })

  it('offers the sign-in when the site asks for it, and then reads a public video', async () => {
    const { add, read } = open(ASKS, video('public'))
    expect(await read()).toMatchObject({
      asked: ['guest'],
      failure: { kind: 'sign-in', signIn: 'none' },
    })
    await add()
    expect(await read()).toMatchObject({
      asked: ['guest', 'member of-instagram'],
      reply: { status: 'ok' },
    })
    expect((await read(true)).asked).toEqual(['guest'])
    const logs = readdirSync(join(root, 'logs')).map((name) =>
      readFileSync(join(root, 'logs', name), 'utf8'),
    )
    expect(logs.join()).not.toContain('of-instagram')
  })

  it('with an age limit is saved with the sign-in of an account that may watch it', async () => {
    const limit =
      'ERROR: [Instagram] CKiteReel01: Restricted Video: You must be 18 years old or over'
    const { add, read } = open(limit, video('public'))
    expect(await read()).toMatchObject({
      asked: ['guest'],
      failure: { kind: 'age-check', signIn: 'none' },
    })
    await add()
    expect(await read()).toMatchObject({
      asked: ['guest', 'member of-instagram'],
      reply: { status: 'ok' },
    })
    // The sign-in has expired, or the account may not watch it. Then nothing else is tried.
    expect(await open(limit, limit).read()).toMatchObject({
      asked: ['guest', 'member of-instagram'],
      failure: { kind: 'age-check', signIn: 'not-accepted' },
    })
    expect((await open(limit, video('private')).read()).failure).toMatchObject({ kind: 'private' })
  })

  it('stays out when it is private, or when the site does not say that it is public', async () => {
    const hidden = open(ASKS, video('private'))
    await hidden.add()
    expect(await hidden.read()).toMatchObject({ failure: { kind: 'private' } })
    expect((await open(ASKS, video()).read()).failure).toMatchObject({ kind: 'not-public' })
  })

  it('is not asked for with a sign-in when the site calls it private', async () => {
    const { add, read } = open(
      'ERROR: [Instagram] CKiteReel01: This content is only available for registered users who follow this account',
      video('public'),
    )
    await add()
    expect(await read()).toMatchObject({ asked: ['guest'], failure: { kind: 'private' } })
  })

  it('explains a story that Instagram does not show, with and without a sign-in', async () => {
    const story = 'https://www.instagram.com/stories/kites/'
    const refusal =
      'ERROR: [instagram:story] You need to log in to access this content. Use --cookies-from-browser or --cookies for the authentication.'
    const { add, read } = open(refusal, refusal)
    const { failure: asGuest } = await read(false, story)
    expect(asGuest).toMatchObject({ kind: 'story', signIn: 'none' })
    expect(failureMessage(asGuest!)).toContain('It shows stories only to people who are signed in')
    await add()
    const { failure } = await read(false, story)
    expect(failure).toMatchObject({ kind: 'story', signIn: 'not-accepted' })
    expect(failureMessage(failure!)).toContain('did not accept the saved sign-in')
  })

  it.each([
    ['This story has ended', 'story-ended'],
    ['Instagram wants a check of this account', 'account-check'],
    ['This account is private', 'private'],
  ])('offers no other sign-in when that is not the reason: %s', async (reason, kind) => {
    const story = 'https://www.instagram.com/stories/kites/'
    const { add, read } = open(ASKS, `ERROR: [instagram:story] kites: ${reason}`)
    await add()
    const { asked, failure } = await read(false, story)
    // The site is asked once with the sign-in, and not again.
    expect(asked).toEqual(['guest', 'member of-instagram'])
    expect(failure).toMatchObject({ kind })
    expect(failure).not.toHaveProperty('signIn')
  })

  it('says so when the site does not accept the sign-in any more', async () => {
    const { add, read } = open(ASKS, ASKS)
    await add()
    const { failure } = await read()
    expect(failure).toMatchObject({ kind: 'sign-in', signIn: 'not-accepted' })
    expect(failureMessage(failure!)).toMatch(/^Instagram did not accept the saved sign-in/)
    expect(existsSync(join(root, 'instagram-session', 'session.bin'))).toBe(true)
  })
})
