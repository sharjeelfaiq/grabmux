import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { FAILURES } from '../../../shared/src/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { linkOf } from './fake-details'
import { fakeEngine, sampleText } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const refused = errors.find(({ kind }) => kind === 'private')!.output
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    works_00002: { title: 'Second video' },
    refused_001: { title: 'Refused video', download: { error: refused } },
    blocked_001: { title: 'Blocked video', download: { error: sampleText('bot-check.txt') } },
    hangs_00001: { title: 'Endless video', download: 'hang' },
  })
})
test.beforeEach(async () => {
  const folder = newProfile()
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await app.evaluate(({ dialog, BrowserWindow }, folder) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [folder] })
    const window = BrowserWindow.getAllWindows()[0]!
    const bar: unknown[] = []
    Object.assign(globalThis, { bar })
    window.setProgressBar = (value, options) => void bar.push(options?.mode ?? value)
  }, folder)
  await setInFront(false)
  await button('Change folder').click()
  await expect(page.getByRole('group', { name: 'Save folder' })).toContainText(folder)
})
test.afterEach(() => app.close())

/** Whether the window has the focus depends on the PC that runs the tests. */
const setInFront = (isInFront: boolean) =>
  app.evaluate(({ BrowserWindow }, isInFront) => {
    BrowserWindow.getAllWindows()[0]!.isFocused = () => isInFront
  }, isInFront)
const button = (name: string) => page.getByRole('button', { name, exact: true })
const openPage = (name: RegExp) =>
  page.getByRole('navigation').getByRole('button', { name }).click()
const shown = () =>
  app.evaluate(() =>
    (
      globalThis as unknown as { shownNotifications: Electron.Notification[] }
    ).shownNotifications.map(({ title, body }) => `${title} | ${body}`),
  )
const clickNotification = () =>
  app.evaluate(() => {
    const { shownNotifications } = globalThis as unknown as {
      shownNotifications: Electron.Notification[]
    }
    shownNotifications.at(-1)!.emit('click')
  })
const taskbar = () => app.evaluate(() => (globalThis as unknown as { bar: unknown[] }).bar)

async function download(id: string) {
  await pasteLink(page, linkOf(id))
  await page.getByRole('contentinfo').getByRole('button', { name: 'Download' }).click()
}
async function startQueue(...ids: string[]) {
  for (const id of ids) {
    await pasteLink(page, linkOf(id))
    await button('Add to queue').click()
    await expect(page.getByRole('status')).toContainText('Added to the queue')
  }
  await openPage(/^Queue/)
  await button('Start queue').click()
}

test('tells that a video was saved, and a click shows it', async () => {
  await download('works_00001')
  await openPage(/^Settings/)
  await expect.poll(shown).toEqual(['Saved and checked | First video'])
  await clickNotification()
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  const bar = await taskbar()
  expect(bar).toContain('normal')
  expect(bar.at(-1)).toBe(-1)
})

test('tells why a video was not saved, and is silent after a cancel', async () => {
  await download('refused_001')
  await expect(page.getByRole('alert')).toContainText(FAILURES.private.title)
  const expected = [`${FAILURES.private.title} | Not saved: Refused video`]
  await expect.poll(shown).toEqual(expected)
  await button('Use another link').click()

  await download('hangs_00001')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await expect.poll(async () => (await taskbar()).at(-1)).toBe('normal')
  await button('Cancel download').click()
  await button('Stop and delete files').click()
  await expect(page.getByRole('status')).toContainText('stopped')
  expect((await taskbar()).at(-1)).toBe(-1)
  expect(await shown()).toEqual(expected)
})

test('tells about the queue once, when it ends', async () => {
  await startQueue('works_00001', 'refused_001', 'works_00002')
  await expect.poll(shown).toEqual(['The queue has ended | 2 videos saved, 1 not saved'])
  await openPage(/^Download/)
  await clickNotification()
  await expect(page.getByRole('list', { name: 'Videos in the queue' })).toBeVisible()
  expect((await taskbar()).at(-1)).toBe(-1)
})

test('tells why the queue stopped', async () => {
  await startQueue('works_00001', 'blocked_001', 'works_00002')
  const reason = FAILURES['bot-check'].title
  await expect.poll(shown).toEqual([`The queue stopped | ${reason}. 1 video saved`])
})

test('is silent while Grabmux is in front, or when turned off in Settings', async () => {
  await setInFront(true)
  await download('works_00001')
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  await button('Save another video').click()

  await setInFront(false)
  await openPage(/^Settings/)
  const choice = page.getByRole('radiogroup', { name: 'Notifications' })
  await expect(choice.getByRole('radio', { name: 'On' })).toBeChecked()
  await choice.getByRole('radio', { name: 'Off' }).click()
  await expect(choice.getByRole('radio', { name: 'Off' })).toBeChecked()
  await openPage(/^Download/)
  await download('works_00002')
  await expect(page.getByRole('status')).toContainText('Saved and checked')
  expect(await shown()).toEqual([])
})
