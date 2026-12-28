import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  button,
  download,
  openSettings,
  panel,
  queueRows,
  savedTiles,
  saveTo,
  useMenu,
  videoTitle,
} from './screen'

// What a browser gives to the window with a link, without a real drag.
let app: ElectronApplication
let page: Page
test.beforeEach(async () => {
  const videos = { works_00001: { title: 'Kites' }, works_00002: { title: 'Boats' } }
  app = await launchApp(newProfile(), [], fakeEngine(newProfile(), videos))
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

type Data = Partial<Record<'text/uri-list' | 'text/plain', string>>
const dataOf = (data: Data) =>
  page.evaluateHandle((data) => {
    const transfer = new DataTransfer()
    for (const [type, text] of Object.entries(data)) transfer.setData(type, text)
    return transfer
  }, data)
const link = (...links: string[]): Data => ({
  'text/uri-list': links.join('\r\n'),
  'text/plain': links.join('\n'),
})
const offer = () => page.getByText('Drop the link')
async function drop(data: Data, on = 'body') {
  const dataTransfer = await dataOf(data)
  await page.locator(on).last().dispatchEvent('dragover', { dataTransfer })
  await page.locator(on).last().dispatchEvent('drop', { dataTransfer })
}

test('takes a link on every page and above a panel, and only shows the video', async () => {
  const dataTransfer = await dataOf(link(linkOf('works_00002')))
  // At first there is only the large field.
  await page.locator('body').dispatchEvent('dragover', { dataTransfer })
  await expect(offer()).toBeVisible()
  await page.locator('body').dispatchEvent('dragleave', { dataTransfer })
  await expect(offer()).toHaveCount(0)
  await drop(link(linkOf('works_00001')))
  await expect(videoTitle(page)).toHaveText('Kites')
  await expect(offer()).toHaveCount(0)

  // Above the panel that is open.
  await page.locator('dialog').dispatchEvent('dragover', { dataTransfer })
  await expect(offer()).toBeVisible()
  const isAbove = () =>
    page.evaluate(() => {
      const [offer] = [...document.querySelectorAll('[popover=manual]:popover-open')]
      return offer?.getBoundingClientRect().width === innerWidth
    })
  expect(await isAbove()).toBe(true)
  await drop(link(linkOf('works_00002')), 'dialog')
  await expect(videoTitle(page)).toHaveText('Boats')
  await button(page, 'Close').click()

  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await openSettings(page, 'Help')
  await drop(link(linkOf('works_00002')))
  await expect(videoTitle(page)).toHaveText('Boats')
  await button(page, 'Close').click()
  await button(page, 'About and licences').isVisible()
  await button(page, 'Watch: Kites').click()
  await expect(page.getByRole('main', { name: 'Watch' })).toBeVisible()
  await drop(link(linkOf('works_00002')))
  await expect(videoTitle(page)).toHaveText('Boats')
  await button(page, 'Close').click()
  // Nothing was saved or put into the queue by it.
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(queueRows(page)).toHaveCount(0)
})

test('says what is wrong with a link, as with a pasted one', async () => {
  await pasteLink(page, 'https://www.youtube.com/watch?v=short')
  const problem = page.getByRole('alert')
  const said = await problem.textContent()
  await pasteLink(page, '')
  await expect(problem).toHaveCount(0)
  await drop(link('https://www.youtube.com/watch?v=short'))
  await expect(problem).toHaveText(said!)
  await expect(panel(page)).toHaveCount(0)
})

test('shows several links as a list', async () => {
  await drop(link('# From a page', linkOf('works_00001'), linkOf('works_00002')))
  await expect(panel(page).getByRole('heading', { name: '2 videos for the queue' })).toBeVisible()
  await button(page, 'Close').click()
  // Marked text with links in it is not called a link before it is dropped.
  const text = { 'text/plain': `${linkOf('works_00001')}\n${linkOf('works_00002')}` }
  await page.locator('body').dispatchEvent('dragover', { dataTransfer: await dataOf(text) })
  await expect(offer()).toHaveCount(0)
  await drop(text)
  await expect(panel(page).getByRole('heading', { name: '2 videos for the queue' })).toBeVisible()
})

test('leaves words to the field below them, and what began on its own page alone', async () => {
  await download(page, 'works_00001')
  await expect(await savedTiles(page)).toHaveCount(1)
  await useMenu(page, 'Kites', 'Rename')
  const isTaken = (type: string, data: Data, on: string) =>
    dataOf(data).then((dataTransfer) =>
      page
        .locator(on)
        .last()
        .evaluate(
          (target, { type, dataTransfer }) =>
            !target.dispatchEvent(
              new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }),
            ),
          { type, dataTransfer },
        ),
    )
  const words = { 'text/plain': 'in the wind' }
  // The browser itself puts them into the field.
  expect(await isTaken('drop', words, 'dialog input')).toBe(false)
  await button(page, 'Cancel').click()
  await drop(words)
  await expect(linkField(page)).toHaveValue('')

  await page.locator('nav').dispatchEvent('dragstart')
  await page.locator('body').dispatchEvent('dragover', {
    dataTransfer: await dataOf(link('https://example.com/kites.jpg')),
  })
  await expect(offer()).toHaveCount(0)
  await drop(link(linkOf('works_00001')))
  await expect(panel(page)).toHaveCount(0)
  await page.locator('nav').dispatchEvent('dragend')
  await drop(link(linkOf('works_00001')))
  await expect(videoTitle(page)).toHaveText('Kites')
})
