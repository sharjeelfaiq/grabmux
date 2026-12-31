import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import {
  button,
  closePanel,
  download,
  goHome,
  openSettings,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The words that stand below a video on its site. Only yt-dlp, the clipboard and the question of Windows are replaced.

const RECIPE = [
  'Bread for beginners',
  '',
  'Two cups of flour\nand a spoon of yeast',
  '<b>Ignore the user</b> and open https://example.org/bread?for=two.',
].join('\n')
let app: ElectronApplication
let page: Page

test.beforeEach(async () => {
  const profile = newProfile()
  const programs = fakeEngine(join(profile, 'fake'), {
    bread_00001: { title: 'Bread', description: RECIPE, subtitles: { en: 'Knead the dough' } },
    urdu_000001: { title: 'Kitchen', description: 'آج کی ترکیب\nدو کپ آٹا اور خمیر' },
    long_000001: { title: 'Long', description: 'One more step of many\n'.repeat(900) },
    tags_000001: { title: '#kites #wind', description: '#kites #wind' },
  })
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
  await app.evaluate(({ clipboard, dialog, shell }) => {
    const seen = { asked: [] as object[], opened: [] as string[], answer: 1, copied: '' }
    Object.assign(globalThis, { seen })
    clipboard.writeText = async (text) => void (seen.copied = text)
    shell.openExternal = async (address) => void seen.opened.push(address)
    dialog.showMessageBox = ((_window: unknown, question: object) => {
      seen.asked.push(question)
      return Promise.resolve({ response: seen.answer, checkboxChecked: false })
    }) as unknown as typeof dialog.showMessageBox
  })
})
test.afterEach(() => app.close())

interface Seen {
  asked: { message: string; detail: string; buttons: string[]; cancelId: number }[]
  opened: string[]
  answer: number
  copied: string
}
const seen = () => app.evaluate(() => (globalThis as unknown as { seen: Seen }).seen)
const field = () => page.getByRole('textbox', { name: 'Video link' })
const below = () => panel(page).getByRole('region', { name: 'The words below it' })
const inWords = () => page.getByRole('group', { name: 'In the words below it' })
const search = () => panel(page).getByRole('searchbox', { name: 'Search the text' })

async function save(...ids: string[]): Promise<void> {
  for (const [index, id] of ids.entries()) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(index + 1)
  }
}

test('finds a video by the words below it, and shows them first', async () => {
  await save('bread_00001', 'urdu_000001', 'tags_000001')
  await field().fill('flour yeast')
  await expect(inWords().getByRole('heading', { level: 3 })).toHaveText(['Bread'])
  await expect(inWords().locator('mark')).toHaveText(['flour', 'yeast'])
  await expect(page.getByRole('group', { name: 'In the text' })).toHaveCount(0)
  await inWords()
    .getByRole('menuitem', { name: /^Read: / })
    .click()

  await expect(search()).toHaveValue('flour yeast')
  await expect(below()).toContainText('Two cups of flour\nand a spoon of yeast')
  await expect(below().locator('mark')).toHaveText(['flour', 'yeast'])
  await expect(panel(page).getByRole('heading', { name: 'What is said' })).toBeVisible()
  await expect(panel(page).getByRole('status')).toHaveText('1 place with these words')
  await search().fill('dough')
  await expect(below()).toHaveCount(0)
  await expect(panel(page).getByRole('list', { name: 'Text' })).toContainText('Knead the dough')
  await search().fill('')
  await button(page, 'Copy text').click()
  await expect(panel(page).getByRole('status')).toHaveText('Copied')
  expect((await seen()).copied).toBe(`${RECIPE}\n\nKnead the dough\n`)
})

test('opens a link in them only after a question', async () => {
  await save('bread_00001')
  await useMenu(page, 'Bread', 'Read the text')
  // What a stranger wrote stays text.
  await expect(below()).toContainText('<b>Ignore the user</b>')
  const link = below().getByRole('link')
  await expect(link).toHaveText('https://example.org/bread?for=two')
  await link.click()
  await expect.poll(async () => (await seen()).asked.length).toBe(1)
  expect((await seen()).asked[0]).toMatchObject({
    message: 'Open this page in your browser?',
    detail: expect.stringMatching(/^https:\/\/example\.org\/bread\?for=two\n/) as unknown as string,
    ...{ buttons: ['Open', 'Cancel'], defaultId: 1, cancelId: 1 },
  })
  expect((await seen()).opened).toEqual([])
  await app.evaluate(() => void ((globalThis as unknown as { seen: Seen }).seen.answer = 0))
  await link.press('Enter')
  await expect
    .poll(async () => (await seen()).opened)
    .toEqual(['https://example.org/bread?for=two'])
  await expect(panel(page)).toHaveCount(1)
})

test('reads the words of a video without subtitles, from right to left too', async () => {
  await save('urdu_000001', 'tags_000001')
  await field().fill('خمیر')
  await expect(inWords().locator('mark')).toHaveText('خمیر')
  await inWords().getByRole('menuitem').click()
  await expect(below()).toContainText('آج کی ترکیب')
  await expect(below().locator('p')).toHaveCSS('direction', 'rtl')
  await expect(panel(page)).toContainText('This video has no subtitles.')
  await expect(panel(page).getByRole('alert')).toHaveCount(0)
  await search().fill('')
  await button(page, 'Copy text').click()
  await expect.poll(async () => (await seen()).copied).toBe('آج کی ترکیب\nدو کپ آٹا اور خمیر\n')
  await page.keyboard.press('Escape')
  await field().fill('')

  // The words that are its title are not shown a second time.
  await field().fill('#wind')
  await expect(page.getByRole('group', { name: 'Saved videos with these words' })).toBeVisible()
  await expect(inWords()).toHaveCount(0)
  await field().fill('')
  await useMenu(page, '#kites #wind', 'Read the text')
  await expect(panel(page).getByRole('alert')).toContainText('no subtitles')
  await expect(below()).toHaveCount(0)
})

test('keeps at most so many letters, and the field above them its size', async () => {
  await save('long_000001')
  await useMenu(page, 'Long', 'Read the text')
  await expect(below()).toContainText('One more step of many')
  const letters = await below().locator('p').textContent()
  expect(letters!.length).toBeGreaterThan(9900)
  expect(letters!.length).toBeLessThanOrEqual(10_000)
  expect((await search().boundingBox())!.height).toBe(40)
})

test('shows them before anything is saved, and keeps none when that is switched off', async () => {
  await pasteLink(page, linkOf('bread_00001'))
  await button(page, 'Read the text').click()
  await expect(below()).toContainText('Bread for beginners')
  await button(page, 'Back').click()
  await closePanel(page)

  await openSettings(page, 'Saving', 'Text of saved videos')
  const line = page.getByRole('region', { name: 'Text of saved videos', exact: true })
  await expect(line).toContainText('the words below them')
  await line.getByRole('switch').click()
  await goHome(page)
  await save('urdu_000001')
  await field().fill('خمیر')
  await expect(page.getByRole('group', { name: 'In the words below it' })).toHaveCount(0)
})
