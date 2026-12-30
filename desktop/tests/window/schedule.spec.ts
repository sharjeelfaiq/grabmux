import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import {
  menuLine,
  addToQueue,
  button,
  queueRows,
  savedTiles,
  saveTo,
  stop,
  openPart,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.
let app: ElectronApplication
let page: Page
let profile: string
let programs: string
const open = async () => {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(async () => {
  programs = fakeEngine(join(newProfile(), 'engine'), {
    works_00001: { title: 'First video' },
    hangs_00001: { title: 'Endless video', download: 'hang' },
  })
  profile = newProfile()
  await open()
  await saveTo(app, page, newProfile())
})
test.afterEach(() => app.close())

const press = (name: string) => button(page, name).click()
/** With one waiting video it has only the choice of a time. */
const menu = () => button(page, 'More: All waiting videos')
const notice = () => page.getByRole('status').filter({ hasText: /^The queue/ })
const dialog = () => page.getByRole('dialog', { name: 'Start the queue later' })
/** Both in milliseconds from now. */
const plan = (start: number, pause: number | null) =>
  page.evaluate(
    ({ start, pause }) =>
      grabmux.scheduleQueue({
        startAt: Date.now() + start,
        pauseAt: pause === null ? null : Date.now() + pause,
        staysAwake: false,
      }),
    { start, pause },
  )

test('asks for the times, shows them also after a restart, and takes them back', async () => {
  await expect(menu()).toHaveCount(0)
  await addToQueue(page, 'works_00001')
  await menu().click()
  await menuLine(page, 'Start later').click()
  await dialog().getByLabel('Start at').fill('')
  await dialog().getByRole('button', { name: 'Set time' }).click()
  await expect(dialog().getByRole('alert')).toHaveText('Choose a time for the start.')
  await dialog().getByLabel('Start at').fill('02:30')
  await dialog().getByRole('switch', { name: 'Pause at another time' }).click()
  await dialog().getByLabel('Pause at', { exact: true }).fill('06:45')
  await dialog()
    .getByLabel(/^Keep the PC awake/)
    .check()
  await dialog().getByRole('button', { name: 'Set time' }).click()
  await expect(dialog()).toHaveCount(0)
  await expect(notice()).toContainText(/starts (today|tomorrow) at .*30.* and pauses .*45/)
  await expect(menu()).toHaveCount(0)

  await app.close()
  await open()
  await openPart(page, 'Downloading')
  await expect(notice()).toContainText(/starts .*30/)
  await press('Change time')
  await expect(dialog().getByLabel('Start at')).toHaveValue('02:30')
  await expect(dialog().getByLabel('Pause at', { exact: true })).toHaveValue('06:45')
  await dialog().getByRole('button', { name: 'Cancel' }).click()
  await press('Do not start by itself')
  await expect(notice()).toHaveCount(0)
  await menu().click()
  await expect(menuLine(page, 'Start later')).toBeVisible()
})

test('starts and pauses by itself, and goes on when the user wants it', async () => {
  test.slow()
  await addToQueue(page, 'works_00001', 'hangs_00001')
  await plan(1000, 14_000)
  await expect(await savedTiles(page)).toHaveCount(1, { timeout: 25_000 })
  await openPart(page, 'Downloading')
  await expect(notice()).toContainText('The queue pauses')
  await expect(notice()).toContainText('The queue was paused', { timeout: 30_000 })
  // It waits with what it has, and nothing is running.
  await expect(queueRows(page)).toHaveCount(1)
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await press('Go on now')
  await expect(notice()).toHaveCount(0)
  await expect(page.getByRole('progressbar')).toBeVisible()
  // While something is running, Grabmux asks before it closes.
  await stop(page, 'Endless video')
  await expect(page.getByRole('progressbar')).toHaveCount(0)
})

test('says that the queue did not start, because Grabmux was closed', async () => {
  await addToQueue(page, 'works_00001')
  await plan(1500, null)
  await app.close()
  await new Promise((done) => setTimeout(done, 1500))
  await open()
  await openPart(page, 'Downloading')
  await expect(notice()).toContainText('The queue did not start')
  await expect(await savedTiles(page)).toHaveCount(0)
  await openPart(page, 'Downloading')
  await press('Start now')
  await expect(await savedTiles(page)).toHaveCount(1)
  await openPart(page, 'Downloading')
  await expect(notice()).toHaveCount(0)
})
