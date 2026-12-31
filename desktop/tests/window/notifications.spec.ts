import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { FAILURES } from '../../../shared/src/facts/problems/failures'
import errors from '../samples/errors.json' with { type: 'json' }
import { fakeEngine, sampleText } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import {
  addToQueue,
  button,
  download,
  goHome,
  lastDownload,
  openSettings,
  partButton,
  savedTiles,
  saveTo,
  stop,
} from './screen'

// The real window and backend. Only yt-dlp is replaced, so YouTube is never contacted.
const refused = errors.find(({ kind }) => kind === 'private')!.output
let programs: string
let app: ElectronApplication
let page: Page
let heard: () => Promise<string[]>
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
  app = await launchApp(newProfile(), [], programs)
  page = await app.firstWindow()
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    const bar: unknown[] = []
    Object.assign(globalThis, { bar })
    window.setProgressBar = (value, options) => void bar.push(options?.mode ?? value)
    // The computer of the tests can give the window the focus late. Only comeToFront does that here.
    const { emit } = window
    window.emit = (name: string, ...rest: unknown[]) =>
      (name !== 'focus' || rest[0] === 'by the test') && emit.call(window, name, ...rest)
  })
  await setInFront(false)
  await saveTo(app, page, newProfile())
  heard = await listen(page)
})
test.afterEach(() => app.close())

/** Whether the window has the focus depends on the PC that runs the tests. */
const setInFront = (isInFront: boolean) =>
  app.evaluate(({ BrowserWindow }, isInFront) => {
    BrowserWindow.getAllWindows()[0]!.isFocused = () => isInFront
  }, isInFront)
const shown = () =>
  app.evaluate(() =>
    (
      globalThis as unknown as { shownNotifications: Electron.Notification[] }
    ).shownNotifications.map(
      // A notification that is not silent would play the sound of Windows beside ours.
      ({ title, body, silent }) => `${title} | ${body}${silent ? '' : ' | not silent'}`,
    ),
  )
const clickNotification = () =>
  app.evaluate(() => {
    const { shownNotifications } = globalThis as unknown as {
      shownNotifications: Electron.Notification[]
    }
    shownNotifications.at(-1)!.emit('click')
  })
const taskbar = () => app.evaluate(() => (globalThis as unknown as { bar: unknown[] }).bar)
/** As if somebody looked at Grabmux. The failure in the taskbar has been seen then. */
const comeToFront = () =>
  app.evaluate(
    ({ BrowserWindow }) => void BrowserWindow.getAllWindows()[0]!.emit('focus', 'by the test'),
  )

async function startQueue(...ids: string[]) {
  await addToQueue(page, ...ids)
  await button(page, 'Start all').click()
}

test('shows notifications without a sound when sounds are off, and plays both in Settings', async () => {
  await openSettings(page, 'App', 'Notification sound')
  await button(page, 'Play "Completed"').click()
  await expect.poll(heard).toEqual(['saved'])
  await button(page, 'Play "Failed"').click()
  await expect.poll(heard).toEqual(['saved', 'needs_you'])
  const choice = page.getByRole('switch', { name: 'Sounds' })
  await expect(choice).toBeChecked()
  await choice.click()
  await expect(choice).not.toBeChecked()
  await goHome(page)
  await download(page, 'works_00001')
  await expect.poll(shown).toEqual(['Saved and checked | First video'])
  // Longer than the sound.
  await page.waitForTimeout(1500)
  expect(await heard()).toHaveLength(2)
})

test('lets the user choose another sound, of Grabmux or of Windows', async () => {
  await app.close()
  const folder = newProfile()
  writeFileSync(join(folder, 'Windows Notify Test.wav'), wav())
  process.env['GRABMUX_TEST_SOUNDS'] = folder
  const profile = newProfile()
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  heard = await listen(page)
  await saveTo(app, page, newProfile())
  await setInFront(false)

  await openSettings(page, 'App', 'Notification sound')
  const choices = page.getByRole('radiogroup', { name: 'Notification sound' }).getByRole('radio')
  await expect(choices).toHaveCount(6)
  await expect(choices.first()).toHaveAccessibleName('Two lines, one note, default')
  await expect(choices.first()).toBeChecked()
  // A press plays it. The next one stops it, so only the last one is heard to its end.
  await page.getByRole('radio', { name: 'In the pocket' }).click()
  await page.getByRole('radio', { name: 'Grab-mux' }).click()
  await expect.poll(heard).toEqual(['grab_mux_saved'])
  await button(page, 'Play "Failed"').click()
  await expect.poll(heard).toEqual(['grab_mux_saved', 'grab_mux_needs_you'])
  await goHome(page)
  await download(page, 'works_00001')
  await expect.poll(heard).toHaveLength(3)
  expect((await heard()).at(-1)).toBe('grab_mux_saved')

  await openSettings(page, 'App', 'Notification sound')
  await page.getByRole('radio', { name: 'Windows Notify Test' }).click()
  await expect.poll(heard).toHaveLength(4)
  expect((await heard()).at(-1)).toBe('Windows%20Notify%20Test')
  await expect(page.getByText('This is one sound, so it is heard for both.')).toBeVisible()
  await app.close()

  // It is kept. When Windows has it no more, the usual one is heard and the list says so.
  rmSync(join(folder, 'Windows Notify Test.wav'))
  app = await launchApp(profile, [], programs)
  delete process.env['GRABMUX_TEST_SOUNDS']
  page = await app.firstWindow()
  heard = await listen(page)
  await openSettings(page, 'App', 'Notification sound')
  await expect(page.getByText('"Windows Notify Test" is not on this device')).toBeVisible()
  await button(page, 'Play "Completed"').click()
  await expect.poll(heard).toEqual(['saved'])
})

test('says why nothing is heard in the list', async () => {
  await app.close()
  process.env['GRABMUX_TEST_QUIET'] = 'quiet'
  app = await launchApp(newProfile(), [], programs).finally(
    () => delete process.env['GRABMUX_TEST_QUIET'],
  )
  page = await app.firstWindow()
  heard = await listen(page)
  await openSettings(page, 'App', 'Notification sound')
  await expect(page.getByText('Do not disturb is on, so nothing is heard now.')).toBeVisible()
  await page.getByRole('radio', { name: 'The catch' }).click()
  await expect(page.getByRole('radio', { name: 'The catch' })).toBeChecked()
  await page.waitForTimeout(1500)
  expect(await heard()).toEqual([])
})

/** A short silent sound, as Windows has them. */
function wav(): Buffer {
  const values = Buffer.alloc(4410 * 2)
  const header = Buffer.alloc(44)
  header.write('RIFF')
  header.writeUInt32LE(36 + values.length, 4)
  header.write('WAVEfmt ', 8)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(44_100, 24)
  header.writeUInt32LE(88_200, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(values.length, 40)
  return Buffer.concat([header, values])
}

test('tells that a video was saved, and a click shows it', async () => {
  await download(page, 'works_00001')
  await openSettings(page, 'App')
  await expect.poll(shown).toEqual(['Saved and checked | First video'])
  await expect.poll(heard).toEqual(['saved'])
  await clickNotification()
  // It is the first one of what was saved.
  await expect(partButton(page, 'Saved')).toHaveAttribute('aria-current', 'page')
  await expect(button(page, 'Watch: First video')).toBeVisible()
  const bar = await taskbar()
  expect(bar).toContain('normal')
  expect(bar.at(-1)).toBe(-1)
})

test('tells why a video was not saved, and is silent after a cancel', async () => {
  await download(page, 'refused_001')
  await expect(page.getByRole('alert')).toContainText(FAILURES.private.title)
  const expected = [`${FAILURES.private.title} | Not saved: Refused video`]
  await expect.poll(shown).toEqual(expected)
  await expect.poll(heard).toEqual(['needs_you'])
  expect((await taskbar()).at(-1)).toBe('error')
  await comeToFront()
  await button(page, 'Use another link').click()

  await download(page, 'hangs_00001')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', /[1-9]/)
  await expect.poll(async () => (await taskbar()).at(-1)).toBe('normal')
  await stop(page, 'Endless video')
  await expect(lastDownload(page)).toContainText('stopped')
  expect((await taskbar()).at(-1)).toBe(-1)
  expect(await shown()).toEqual(expected)
  expect(await heard()).toHaveLength(1)
})

test('tells about the queue once, when it ends', async () => {
  await startQueue('works_00001', 'refused_001', 'works_00002')
  await expect.poll(shown).toEqual(['The queue has ended | 2 videos saved, 1 not saved'])
  await expect.poll(heard).toEqual(['needs_you'])
  expect((await taskbar()).at(-1)).toBe('error')
  await openSettings(page, 'App')
  await clickNotification()
  await comeToFront()
  await expect(await savedTiles(page)).toHaveCount(2)
  expect((await taskbar()).at(-1)).toBe(-1)
})

test('tells why the queue stopped', async () => {
  await startQueue('works_00001', 'blocked_001', 'works_00002')
  const reason = FAILURES['bot-check'].title
  await expect.poll(shown).toEqual([`The queue stopped | ${reason}. 1 video saved`])
  await expect.poll(heard).toEqual(['needs_you'])
})

test('plays one sound for a queue, also while the window is hidden', async () => {
  await addToQueue(page, 'works_00001', 'works_00002')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.hide())
  // A mouse finds nothing in a hidden window.
  await button(page, 'Start all').dispatchEvent('click')
  await expect.poll(shown).toEqual(['The queue has ended | 2 videos saved'])
  await expect.poll(heard).toEqual(['saved'])
})

test('shows nothing while Grabmux is in front, or when turned off in Settings', async () => {
  await setInFront(true)
  await download(page, 'works_00001')
  await expect(lastDownload(page)).toContainText('Saved and checked')
  // The page says it, and the sound is the same.
  await expect.poll(heard).toEqual(['saved'])

  await setInFront(false)
  await openSettings(page, 'App')
  const choice = page.getByRole('switch', { name: 'Notifications' })
  await expect(choice).toBeChecked()
  await choice.click()
  await expect(choice).not.toBeChecked()
  await goHome(page)
  await download(page, 'works_00002')
  await expect(lastDownload(page)).toContainText('Second video')
  expect(await shown()).toEqual([])
  // Without a notification behind other windows, a sound would say nothing.
  expect(await heard()).toHaveLength(1)
})

for (const quiet of ['quiet', 'unknown'] as const) {
  test(`plays nothing itself when Windows says "${quiet}"`, async () => {
    await app.close()
    process.env['GRABMUX_TEST_QUIET'] = quiet
    const profile = newProfile()
    app = await launchApp(profile, [], programs).finally(
      () => delete process.env['GRABMUX_TEST_QUIET'],
    )
    page = await app.firstWindow()
    heard = await listen(page)
    await saveTo(app, page, newProfile())
    await setInFront(false)
    await download(page, 'works_00001')
    // Windows plays its own sound with a notification only when that disturbs nobody.
    const end = quiet === 'unknown' ? ' | not silent' : ''
    await expect.poll(shown).toEqual([`Saved and checked | First video${end}`])
    await page.waitForTimeout(1500)
    expect(await heard()).toEqual([])
  })
}
