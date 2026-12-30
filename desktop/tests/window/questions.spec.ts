import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Locator, type Page } from '@playwright/test'
import { fakeDetails, linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  addToQueue,
  button,
  download,
  menuLine,
  openPart,
  openSettings,
  panel,
  saveTo,
  savedTiles,
  stop,
  unfold,
  useMenu,
} from './screen'

// Every question has the same form: the title and the answers stay in view, the safe answer is yellow, comes
// first and has the focus, and what deletes is written in the colour for problems.
const LIST = 'PLshort_0000001'
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const videos = {
    works_00001: { title: 'Kites' },
    hangs_00001: { title: 'Boats', download: 'hang' as const },
    [LIST]: { title: 'Short films', listOf: 3 },
  }
  app = await launchApp(newProfile(), [], fakeEngine(join(newProfile(), 'engine'), videos))
  page = await app.firstWindow()
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const question = (name: string) => page.getByRole('dialog', { name, exact: true })
const answers = (question: Locator) => question.locator('footer').getByRole('button')
const styleOf = (part: Locator, name: 'color' | 'backgroundColor') =>
  part.evaluate((one, name) => getComputedStyle(one)[name], name)
const setSize = (width: number, height: number) =>
  app.evaluate(
    ({ BrowserWindow }, [width, height]) =>
      BrowserWindow.getAllWindows()[0]!.setContentSize(width!, height!),
    [width, height],
  )
const YELLOW = 'rgb(255, 198, 41)'
const RED = 'rgb(163, 38, 27)'

interface Form {
  name: string
  answers: string[]
  /** Which of them delete or remove something. */
  red?: string[]
  /** What has the focus, if it is not the first answer. */
  first?: Locator
  /** What opened it, and has the focus again after Escape. */
  opener?: Locator
}

/** Looks at an open question in a large and in the smallest window, and closes it with Escape. */
async function check({ name, answers: names, red = [], first, opener }: Form) {
  const dialog = question(name)
  await expect(dialog).toBeVisible()
  const all = answers(dialog)
  await expect(all).toHaveText(names)
  await expect(first ?? all.first()).toBeFocused()
  expect(await styleOf(all.first(), 'backgroundColor')).toBe(YELLOW)
  for (const one of names) {
    const answer = dialog.getByRole('button', { name: one, exact: true })
    if (red.includes(one)) expect(await styleOf(answer, 'color')).toBe(RED)
    else expect(await styleOf(answer, 'color')).not.toBe(RED)
  }
  await setSize(640, 440)
  await expect.poll(() => page.evaluate(() => innerHeight)).toBe(440)
  await expect(dialog.getByRole('heading', { name })).toBeInViewport({ ratio: 1 })
  for (const one of await all.all()) await expect(one).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  if (opener) await expect(opener).toBeFocused()
  await expect.poll(() => page.evaluate(() => document.activeElement!.tagName)).not.toBe('BODY')
}

test('stops a download', async () => {
  await download(page, 'hangs_00001')
  await expect(page.getByText('Getting ready')).toHaveCount(0)
  const cancel = button(page, 'Cancel: Boats')
  await cancel.click()
  await check({
    name: 'Stop this download?',
    answers: ['Keep downloading', 'Stop and keep files', 'Stop and delete files'],
    red: ['Stop and delete files'],
    opener: cancel,
  })
  await stop(page, 'Boats')
  await expect(page.getByRole('status')).toContainText('stopped')
})

test('deletes a file, changes its name and clears the history', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  const more = button(page, 'More: Kites')
  await useMenu(page, 'Kites', 'Delete file')
  await check({
    name: 'Delete this file?',
    answers: ['Keep the file', 'Delete the file'],
    red: ['Delete the file'],
    opener: more,
  })
  await useMenu(page, 'Kites', 'Change name')
  const name = panel(page).getByRole('textbox', { name: 'Name' })
  await check({
    name: 'Change name',
    answers: ['Change name', 'Cancel'],
    first: name,
    opener: more,
  })

  await setSize(1180, 740)
  await button(page, 'More: All saved videos').click()
  await menuLine(page, 'Clear history').click()
  await check({
    name: 'Clear the history?',
    answers: ['Keep history', 'Clear history'],
    red: ['Clear history'],
  })
})

test('removes a list in the same kind of question', async () => {
  await pasteLink(page, `https://www.youtube.com/playlist?list=${LIST}`)
  await button(page, 'Follow this playlist').click()
  await button(page, 'Follow').click()
  await button(page, 'Close').click()
  await unfold(page, 'Following')
  await button(page, 'Change: Short films').click()
  const remove = button(page, 'Remove list')
  await remove.click()
  await check({
    name: 'Remove this list?',
    answers: ['Keep the list', 'Remove the list'],
    red: ['Remove the list'],
    opener: remove,
  })
  // Escape has left only the question.
  await expect(panel(page)).toHaveCount(1)
})

test('sets a time with Enter', async () => {
  const openMenu = async () => {
    await button(page, 'More: All waiting videos').click()
    await menuLine(page, 'Start later').click()
  }
  await addToQueue(page, 'works_00001')
  await openPart(page, 'Downloading')
  await openMenu()
  const start = question('Start the queue later').getByLabel('Start at', { exact: true })
  await check({ name: 'Start the queue later', answers: ['Set time', 'Cancel'], first: start })
  await openMenu()
  await start.fill('03:00')
  await start.press('Enter')
  await expect(question('Start the queue later')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Start the queue later' })).toContainText('3:00')
})

test('asks before a sign-in, and before a copy is added', async () => {
  const copy = join(newProfile(), 'copy.json')
  await app.evaluate(({ dialog }, file) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: file })
  }, copy)
  await openSettings(page, 'Lists', 'Move to another device')
  await button(page, 'Save a copy').click()
  await expect.poll(() => existsSync(copy)).toBe(true)
  // A person needs a while to choose, and meanwhile the button is off and has lost the keyboard.
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => {
      await new Promise((done) => setTimeout(done, 500))
      return { canceled: false, filePaths: [file] }
    }
  }, copy)
  const open = button(page, 'Open a copy')
  await open.click()
  await check({ name: 'Add this copy?', answers: ['Add', 'Cancel'], opener: open })

  const failure = { kind: 'bot-check', log: null, engineUpdate: 'none', signIn: 'none' } as const
  await fakeDetails(app, { sample_0001: { reply: { status: 'failed', failure } } })
  await pasteLink(page, linkOf('sample_0001'))
  await button(page, 'Other things to try').click()
  await button(page, 'Use a YouTube sign-in').click()
  await check({
    name: 'Use a YouTube sign-in?',
    answers: ['Stay signed out', 'Choose the file'],
  })
})

test('puts the answers below each other in a narrow window', async () => {
  await download(page, 'works_00001')
  await savedTiles(page)
  await useMenu(page, 'Kites', 'Delete file')
  const lefts = async () =>
    new Set(
      await answers(panel(page)).evaluateAll((all) =>
        all.map((one) => Math.round(one.getBoundingClientRect().left)),
      ),
    ).size
  expect(await lefts()).toBe(2)
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    window.setContentSize(640, 440)
    window.webContents.setZoomFactor(1.5)
  })
  await expect.poll(lefts).toBe(1)
  for (const one of await answers(panel(page)).all()) await expect(one).toBeInViewport({ ratio: 1 })
})
