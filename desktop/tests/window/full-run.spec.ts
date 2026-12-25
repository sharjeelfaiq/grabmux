import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { FAILURES, type FailureKind } from '../../../shared/src/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine, sampleText, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.

const recorded = (kind: FailureKind) => {
  const example = errors.find((error) => error.kind === kind)
  if (!example) throw new Error(`There is no recorded error for ${kind}`)
  return example.output
}
const reading = (kind: FailureKind): Behaviour => ({ readError: recorded(kind) })
const downloading = (kind: FailureKind): Behaviour => ({ download: { error: recorded(kind) } })

/** How to cause each error. A new error type does not compile until it is added here. */
const CAUSES: Record<Exclude<FailureKind, 'engine' | 'not-public' | 'story'>, Behaviour> = {
  private: reading('private'),
  removed: reading('removed'),
  unavailable: reading('unavailable'),
  withheld: reading('withheld'),
  'members-only': reading('members-only'),
  purchase: reading('purchase'),
  region: reading('region'),
  live: reading('live'),
  upcoming: reading('upcoming'),
  drm: reading('drm'),
  'age-check': reading('age-check'),
  'sign-in': reading('sign-in'),
  'no-video': reading('no-video'),
  'bot-check': { readError: sampleText('bot-check.txt') },
  'rate-limit': reading('rate-limit'),
  extraction: reading('extraction'),
  unknown: { readError: 'ERROR: something that nobody has seen before' },
  network: downloading('network'),
  refused: downloading('refused'),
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
  hangs_00001: { download: 'hang' },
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
  await app.evaluate(({ dialog }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
  }, folder)
  await page.getByRole('button', { name: 'Change folder' }).click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
})
test.afterEach(() => app.close())

const download = () =>
  page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()

test('saves a video, and then only the sound of another one', async () => {
  await pasteLink(page, linkOf('works_00001'))
  await expect(page.getByRole('radio', { name: /Best quality/ })).toBeChecked()
  await page.getByRole('radio', { name: /Plays anywhere/ }).check()
  await page.getByRole('radio', { name: /Best quality/ }).check()
  await download()
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  await page.getByRole('button', { name: 'Save another video' }).click()

  await pasteLink(page, linkOf('works_00002'))
  await page.getByRole('radio', { name: /Audio only/ }).check()
  await download()
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  await expect(page.getByRole('status')).toContainText('.m4a')
  const files = readdirSync(folder)
  expect(files.map((name) => name.split('.').at(-1)).sort()).toEqual(['m4a', 'mp4'])
})

/** Electron numbers the requests from 0, and this test makes two. */
const isKeptAwake = () =>
  app.evaluate(({ powerSaveBlocker }) => [0, 1, 2].some((id) => powerSaveBlocker.isStarted(id)))

test('stops a running download and deletes or keeps its files', async () => {
  expect(await isKeptAwake()).toBe(false)
  await pasteLink(page, linkOf('hangs_00001'))
  for (const [button, left] of [
    ['Stop and keep files', 1],
    ['Stop and delete files', 0],
  ] as const) {
    await download()
    await expect(page.getByRole('region', { name: 'Download progress' })).toContainText('%')
    await expect.poll(() => readdirSync(folder)).toHaveLength(1)
    expect(await isKeptAwake()).toBe(true)
    await page.getByRole('button', { name: 'Cancel download' }).click()
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole('status')).toContainText('stopped')
    expect(readdirSync(folder)).toHaveLength(left)
    expect(await isKeptAwake()).toBe(false)
  }
})

for (const kind of kinds) {
  test(`explains the error "${kind}"`, async () => {
    await pasteLink(page, linkOf(idOf(kind)))
    if (CAUSES[kind].download) await download()
    const problem = page.getByRole('alert')
    await expect(problem).toContainText(FAILURES[kind].title)
    await expect(problem).toContainText(FAILURES[kind].message)
    const step = NEXT_STEP[FAILURES[kind].next]
    if (step) await expect(problem.getByRole('button', { name: step })).toBeVisible()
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
