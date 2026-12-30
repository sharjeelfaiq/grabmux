import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import {
  asksForPassword,
  failureMessage,
  FAILURES,
  type FailureKind,
} from '../../../shared/src/facts/problems/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine, sampleText, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  download,
  downloadButton,
  lastDownload,
  now,
  panel,
  savedTiles,
  saveTo,
  stop,
  openReport,
  problemOf,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.

const recorded = (kind: FailureKind) => {
  const example = errors.find((error) => error.kind === kind)
  if (!example) throw new Error(`There is no recorded error for ${kind}`)
  return example.output
}
const reading = (kind: FailureKind): Behaviour => ({ readError: recorded(kind) })
const downloading = (kind: FailureKind): Behaviour => ({ download: { error: recorded(kind) } })

/** How to cause each error. A new error type does not compile until it is added here. */
const CAUSES: Record<
  Exclude<FailureKind, 'engine' | 'stuck' | 'not-public' | 'story' | 'preview' | 'no-files'>,
  Behaviour
> = {
  private: reading('private'),
  removed: reading('removed'),
  unavailable: reading('unavailable'),
  withheld: reading('withheld'),
  'members-only': reading('members-only'),
  purchase: reading('purchase'),
  region: reading('region'),
  password: reading('password'),
  'wrong-password': reading('wrong-password'),
  live: reading('live'),
  'not-live': reading('not-live'),
  upcoming: reading('upcoming'),
  drm: reading('drm'),
  'age-check': reading('age-check'),
  'sign-in': reading('sign-in'),
  'story-ended': reading('story-ended'),
  'account-check': reading('account-check'),
  'no-video': reading('no-video'),
  elsewhere: reading('elsewhere'),
  'refused-site': reading('refused-site'),
  'home-address': reading('home-address'),
  'bot-check': { readError: sampleText('bot-check.txt') },
  'rate-limit': reading('rate-limit'),
  extraction: reading('extraction'),
  unknown: { readError: 'ERROR: something that nobody has seen before' },
  network: reading('network'),
  server: downloading('server'),
  proxy: downloading('proxy'),
  'proxy-kind': downloading('proxy-kind'),
  refused: downloading('refused'),
  'file-too-large': { download: { error: 'OSError: [Errno 27] File too large' } },
  'disk-full': downloading('disk-full'),
  folder: {
    download: { error: "ERROR: unable to open for writing: [Errno 13] Permission denied: 'x'" },
  },
  merge: { download: { error: recorded('merge'), keepsStreams: true } },
  check: { download: 'broken' },
}
const NEXT_STEP = {
  'another-link': 'Use another link',
  'read-again': 'Read the video again',
  'try-again': 'Try again',
  continue: 'Continue download',
  'merge-again': 'Merge again',
  none: null,
}
const kinds = Object.keys(CAUSES) as (keyof typeof CAUSES)[]
const idOf = (kind: keyof typeof CAUSES) => `error${`${kinds.indexOf(kind)}`.padStart(6, '0')}`
const videos: Record<string, Behaviour> = {
  ...Object.fromEntries(kinds.map((kind) => [idOf(kind), CAUSES[kind]])),
  hangs_00001: { title: 'Endless video', download: 'hang' },
}

let programs: string
let app: ElectronApplication
let page: Page
let folder: string
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), videos)
})
test.beforeEach(async () => {
  folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

test('saves a video, and then only the sound of another one', async () => {
  await pasteLink(page, linkOf('works_00001'))
  const quality = (name: RegExp) => panel(page).getByRole('radio', { name })
  await expect(quality(/^Best,/)).toBeChecked()
  await quality(/^Plays anywhere/).check()
  await quality(/^Best,/).check()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await button(page, 'Close').click()

  await pasteLink(page, linkOf('works_00002'))
  await quality(/^Audio only/).check()
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect(lastDownload(page)).toContainText('.m4a')
  await expect(await savedTiles(page)).toHaveCount(2)
  const files = readdirSync(folder)
  expect(files.map((name) => name.split('.').at(-1)).sort()).toEqual(['m4a', 'mp4'])
})

/** Electron numbers the requests from 0, and this test makes two. */
const isKeptAwake = () =>
  app.evaluate(({ powerSaveBlocker }) => [0, 1, 2].some((id) => powerSaveBlocker.isStarted(id)))

test('stops a running download and deletes or keeps its files', async () => {
  expect(await isKeptAwake()).toBe(false)
  for (const [files, left] of [
    ['Stop and keep files', 1],
    ['Stop and delete files', 0],
  ] as const) {
    await download(page, 'hangs_00001')
    await expect(now(page)).toContainText('%')
    await expect.poll(() => readdirSync(folder)).toHaveLength(1)
    expect(await isKeptAwake()).toBe(true)
    await stop(page, 'Endless video', files)
    await expect(lastDownload(page)).toContainText('stopped')
    expect(readdirSync(folder)).toHaveLength(left)
    expect(await isKeptAwake()).toBe(false)
  }
})

for (const kind of kinds) {
  test(`explains the error "${kind}"`, async () => {
    await pasteLink(page, linkOf(idOf(kind)))
    if (CAUSES[kind].download) await downloadButton(page).click()
    const problem = problemOf(page)
    await expect(problem).toContainText(FAILURES[kind].title)
    // This one also offers a sign-in, with its warning.
    const said = failureMessage({ kind, log: null, signIn: 'none' })
    await expect(problem).toContainText(kind === 'age-check' ? said : FAILURES[kind].message)
    // More requests can make a bot check last longer.
    const usual = asksForPassword(kind) ? 'Read the video' : NEXT_STEP[FAILURES[kind].next]
    const step = kind === 'bot-check' ? 'Keep it and remind me later' : usual
    if (step) await expect(problem.getByRole('button', { name: step })).toBeVisible()
    await openReport(page)
    await expect(problem.getByRole('button', { name: 'Open log' })).toBeVisible()
    // Nothing that looks like a finished video may be left behind.
    expect(readdirSync(folder).filter((name) => !name.startsWith('.grabmux-'))).toEqual([])
  })
}

test('explains the error "engine"', async () => {
  const broken = await launchApp()
  try {
    const page = await broken.firstWindow()
    await pasteLink(page, linkOf('works_00001'))
    await expect(page.getByRole('alert')).toContainText(FAILURES.engine.title)
  } finally {
    await broken.close()
  }
})
