import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { ALL_SITES } from '../../../shared/src/facts/sites/sites'
import errors from '../samples/errors.json' with { type: 'json' }
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  button,
  downloadButton,
  goHome,
  lastDownload,
  openSettings,
  panel,
  savedTiles,
  saveTo,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so nothing on the internet is contacted.
// What pages can do with the real one is tested in tests/engine/untested-sites.test.ts.
const LINK = 'https://films.example/kites/'

let engine: string
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  engine = join(newProfile(), 'engine')
  const said = (kind: string) => errors.findLast((error) => error.kind === kind)!.output
  programs = fakeEngine(engine, {
    red: { sample: 'untested.json', title: 'Red kites' },
    several: { sample: 'untested.json#several' },
    nothing: { readError: said('unavailable') },
    harmful: { readError: said('home-address') },
    pirates: { readError: said('refused-site') },
    embedded: { sample: 'dailymotion.json', title: 'Evening kite' },
    x9kite1: { sample: 'dailymotion.json', title: 'Evening kite' },
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
})
test.afterEach(() => app.close())

const calls = () => {
  const file = join(engine, 'calls.txt')
  return existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n') : []
}
/** Pastes a link and reads the notice before the page is opened. */
async function tryLink(name: string) {
  await pasteLink(page, LINK + name)
  await linkField(page).press('Enter')
  await button(page, 'Try it').click()
}

test('says that nobody tested the site, and opens it only when the user wants that', async () => {
  const folder = newProfile()
  await saveTo(app, page, folder)
  const before = calls()
  await pasteLink(page, `${LINK}red?utm_source=mail`)
  await linkField(page).press('Enter')
  const title = 'Grabmux has not been tested with films.example'
  await expect(panel(page).getByRole('heading', { name: title })).toBeVisible()
  await expect(panel(page)).toContainText('It may not work there.')
  await expect(panel(page)).toContainText('Copy-protected, paid and private videos stay out')
  expect(calls()).toEqual(before)

  await button(page, 'Try it').click()
  await expect(panel(page).getByRole('heading', { name: 'Red kites' })).toBeVisible()
  await expect(panel(page)).toContainText('films.example')
  await downloadButton(page).click()
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await expect(await savedTiles(page)).toHaveCount(1)
  expect(readdirSync(folder)).toEqual(['Red kites [red].mp4'])

  // Another page of the same site is another decision.
  await pasteLink(page, `${LINK}several`)
  await linkField(page).press('Enter')
  await expect(button(page, 'Try it')).toBeVisible()
  await button(page, 'Try it').click()
  await expect(panel(page)).toContainText('2 videos on this page')
  await expect(panel(page)).toContainText('Grabmux shows only the first 2.')
})

test('explains why a page does not work', async () => {
  for (const [name, title] of [
    ['nothing', 'Grabmux found no video on this page'],
    ['harmful', 'This leads to an address that is not public'],
    ['pirates', 'Grabmux does not save from films.example'],
  ] as const) {
    await tryLink(name)
    await expect(panel(page)).toContainText(title)
    await expect(panel(page)).not.toContainText('YouTube')
  }
})

test('reads the video of a known site from there', async () => {
  await tryLink('embedded')
  await expect(panel(page).getByRole('heading', { name: 'Evening kite' })).toBeVisible()
  await expect(panel(page)).toContainText('on Dailymotion')
  await expect(linkField(page)).toHaveValue(/dailymotion\.com\/video\/x9kite1/)
})

test('refuses addresses at home, and every untested site when the user does not want them', async () => {
  const before = calls()
  const alert = page.getByRole('alert')
  await pasteLink(page, 'https://router.lan/video')
  await linkField(page).press('Enter')
  await expect(alert).toContainText('not on the public internet')

  await openSettings(page, 'Internet')
  const setting = page.getByRole('switch', { name: 'Try untested websites' })
  await expect(setting).toBeChecked()
  await setting.click()
  await expect(setting).not.toBeChecked()
  await goHome(page)
  await pasteLink(page, `${LINK}red`)
  await linkField(page).press('Enter')
  await expect(alert).toContainText(ALL_SITES)
  await expect(alert).toContainText('You can allow others in Settings under Internet.')
  await expect(button(page, 'Try it')).toHaveCount(0)
  expect(calls()).toEqual(before)
})
