import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeStart, linkOf, startedDownloads } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLines, pasteLink } from './paste'
import {
  button,
  changeAll,
  downloadButton,
  leaveOptions,
  option,
  panel,
  queueRows,
  saveTo,
} from './screen'

// The real window, backend and FFmpeg. Only yt-dlp is replaced.
let programs: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    several_001: {
      sounds: { en: 'English original, medium', de: 'German dubbed-auto', fr: 'French, medium' },
    },
    nothing_001: {},
  })
})
test.beforeEach(async () => {
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const wish = () => option(page, 'Language of the sound')
const language = (name: string) => panel(page).getByRole('checkbox', { name })
const use = () => leaveOptions(page)
const sizeOnButton = async () =>
  Number(/([\d.]+) MB/.exec((await downloadButton(page).textContent()) ?? '')?.[1])
/** What the panel says about the best quality. */
const size = async () => {
  await leaveOptions(page)
  const best = panel(page).getByRole('radio', { name: /^Best/ })
  return Number(/([\d.]+) MB/.exec((await best.getAttribute('aria-label')) ?? '')?.[1])
}
const started = async () => {
  const [first] = (await startedDownloads(app)) as { quality: { sounds?: string[] } }[]
  return first?.quality.sounds
}

test('starts with the original and saves several languages in one file', async () => {
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('several_001'))
  await expect(await wish()).toContainText('English (original)')
  const before = await size()
  await (await wish()).click()
  await expect(panel(page).getByRole('checkbox')).toHaveCount(3)
  await expect(language('English (original)')).toBeChecked()
  await language('German (dubbed by machine)').check()
  await use()
  await expect(await wish()).toContainText('English (original), German (dubbed by machine)')
  await use()
  // More is saved than the list of qualities says, so the button tells how much.
  await expect(downloadButton(page)).toHaveText(/^Download, about [\d.]+ MB$/)
  expect(await sizeOnButton()).toBeGreaterThan(before)
  await downloadButton(page).click()
  await expect.poll(started).toEqual(['en', 'de'])
})

test('offers one language for a file with only sound', async () => {
  await fakeStart(app, { ok: false, problem: 'busy', message: 'Stopped by the test.' })
  await pasteLink(page, linkOf('several_001'))
  await panel(page).getByRole('radio', { name: 'Audio only' }).check()
  await (await wish()).click()
  await panel(page).getByRole('radio', { name: 'French (dubbed)' }).check()
  await use()
  await expect(await wish()).toContainText('French (dubbed)')
  await use()
  await downloadButton(page).click()
  await expect.poll(started).toEqual(['fr'])
})

test('does not ask when there is nothing to choose', async () => {
  await pasteLink(page, linkOf('nothing_001'))
  await expect(downloadButton(page)).toBeVisible()
  await expect(await wish()).toHaveCount(0)
})

test('takes a language for all that wait, and says which video does not have it', async () => {
  await pasteLines(page, linkOf('several_001'), linkOf('nothing_001'))
  await button(page, 'Add 2 videos to queue').click()
  await changeAll(page)
  await panel(page).getByLabel('Language of the sound').selectOption('German sound')
  await button(page, 'Save choice').click()
  await expect(queueRows(page).first()).toContainText('German sound')
  await button(page, 'Start all').click()
  await expect(page.getByText(/does not have every language that you chose/)).toHaveCount(1)
})
