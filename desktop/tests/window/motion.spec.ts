import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeStart, linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { linkField, pasteLink } from './paste'
import {
  menuLine,
  addToQueue,
  button,
  closePanel,
  download,
  lastDownload,
  now,
  panel,
  queueRows,
  saveTo,
  videoTitle,
  openPart,
  openSettings,
  partButton,
} from './screen'

// Everything here also works without motion, which the other tests show.
const known: Record<string, Behaviour> = {
  works_00001: { title: 'First video' },
  works_00002: { title: 'Second video' },
  works_00003: { title: 'Third video' },
  later_00001: { title: 'Slow video', readDelayMs: 1500 },
  later_00002: { title: 'Slower video', readDelayMs: 3000 },
}
let engine: string
let app: ElectronApplication
let page: Page
test.beforeAll(() => void (engine = join(newProfile(), 'engine')))
test.afterEach(() => app.close())

async function open(reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
  app = await launchApp(newProfile(), [], fakeEngine(engine, known))
  page = await app.firstWindow()
  await page.emulateMedia({ reducedMotion })
  await saveTo(app, page, newProfile())
}
/** So slow that a test can look at a motion and press something during it. */
const slowDown = () =>
  page.evaluate(() => {
    for (const time of ['fade', 'short', 'long']) {
      document.documentElement.style.setProperty(`--motion-${time}`, '20s')
    }
  })
/** The names of what moves now. */
const moving = () =>
  page.evaluate(() =>
    document
      .getAnimations()
      .flatMap((one) => (one instanceof CSSAnimation ? [one.animationName] : [])),
  )
/** Presses at once. Playwright would wait until nothing moves any more. */
const press = (name: string) => button(page, name).click({ force: true })
const leaving = () => page.locator('.leaving')

test('opens a panel from its edge, and changes only its content after that', async () => {
  await open()
  await slowDown()
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText('Reading the video')
  expect(await moving()).toContain('panel-comes')
  await expect(videoTitle(page)).toHaveText('Slow video')
  expect(await moving()).not.toContain('panel-comes')
  await expect(leaving()).toHaveCount(0)
})

test('is ready for the next step while a closed panel still leaves', async () => {
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await slowDown()
  await closePanel(page)
  await expect(leaving()).toHaveCount(1)
  await expect(panel(page)).toHaveCount(0)
  // The buttons below the picture of the panel can be pressed.
  await button(page, 'Settings').click()
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible()
  await expect(leaving()).toHaveCount(1)
  await openPart(page, 'Saved')
  await pasteLink(page, linkOf('works_00002'))
  await expect(videoTitle(page)).toHaveText('Second video')
})

test('takes the picture of a closed panel away', async () => {
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await page.keyboard.press('Escape')
  await expect(leaving()).toHaveCount(0)
  await expect(linkField(page)).toBeFocused()
})

test('moves nothing when Windows shall not show animations', async () => {
  await open('reduce')
  await slowDown()
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText('Reading the video')
  expect(await moving()).toEqual([])
  await closePanel(page)
  await expect(leaving()).toHaveCount(0)
  await addToQueue(page, 'works_00001')
  await expect(queueRows(page)).toHaveCount(1)
  expect(await moving()).toEqual([])
})

const direction = () =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((one) => one instanceof CSSAnimation && one.animationName === 'steps')
      .map((one) => {
        const { target } = one.effect as KeyframeEffect
        return `${target!.localName} ${getComputedStyle(target!).getPropertyValue('--from')}`
      }),
  )

test('shows whether a page or a step lies deeper', async () => {
  await open()
  await slowDown()
  const title = (name: string) => page.getByRole('heading', { name, level: 1 })
  // The first page is just there.
  expect(await direction()).toEqual([])
  await button(page, 'Settings').click()
  await expect(title('Settings')).toBeVisible()
  expect(await direction()).toEqual(['main 24px'])
  // It can be used while it still comes in.
  await press('Help')
  await press('About and licences')
  await expect(title('About and licences')).toBeVisible()
  expect(await direction()).toEqual(['main 24px'])
  await press('Back to Settings')
  await expect(title('Settings')).toBeVisible()
  expect(await direction()).toEqual(['main -24px'])
  await partButton(page, 'Saved').click({ force: true })
  await expect(title('Save a video to this PC')).toBeVisible()
  expect(await direction()).toEqual(['main -24px'])
})

test('shows the steps inside a panel in the same way', async () => {
  await open()
  await pasteLink(page, linkOf('works_00001'))
  await expect(videoTitle(page)).toHaveText('First video')
  await slowDown()
  await panel(page)
    .getByRole('button', { name: /^Options/ })
    .click()
  await expect(panel(page)).toHaveAccessibleName('Options')
  expect(await direction()).toEqual(['div 24px', 'div 24px', 'footer 24px'])
  await press('Done')
  await expect(videoTitle(page)).toHaveText('First video')
  expect(await direction()).toEqual(['div -24px', 'div -24px', 'footer -24px'])
})

/** What glides or appears in a list now, by its first words. */
const inList = (name: string) =>
  page.getByRole('list', { name }).evaluate((list) =>
    [...list.children].flatMap((part) =>
      part.getAnimations().map((one) => {
        const [first] = (one.effect as KeyframeEffect).getKeyframes()
        const title = part.querySelector('p.font-semibold')?.textContent
        return `${title} ${first!['translate'] ? 'glides' : 'appears'}`
      }),
    ),
  )

/** Ends what moves now, so that the next motion starts from the real places. */
const arrive = () => page.evaluate(() => document.getAnimations().forEach((one) => one.finish()))

test('lets the rows of the queue glide to their new places', async () => {
  await open()
  await addToQueue(page, 'works_00001', 'works_00002', 'works_00003')
  const list = 'Videos in the queue'
  await expect(queueRows(page)).toHaveCount(3)
  await expect.poll(() => inList(list)).toEqual([])
  await slowDown()
  await press('More: Third video')
  await menuLine(page, 'Move up: Third video').click({ force: true })
  // Each menu has the title of its row too.
  const titles = () => queueRows(page).locator('p.font-semibold:not([popover] *)')
  await expect(titles()).toHaveText(['First video', 'Third video', 'Second video'])
  expect(await inList(list)).toEqual(
    expect.arrayContaining(['Second video glides', 'Third video glides']),
  )
  // The keyboard stays on its button, and it can be pressed again in the middle of the motion.
  await expect(menuLine(page, 'Move up: Third video')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(titles()).toHaveText(['Third video', 'First video', 'Second video'])

  await arrive()
  await menuLine(page, 'Remove: Third video').click({ force: true })
  await expect(titles()).toHaveText(['First video', 'Second video'])
  expect(await inList(list)).toContain('Second video glides')
  await arrive()
  await button(page, 'Undo').press('Enter')
  await expect(titles()).toHaveText(['Third video', 'First video', 'Second video'])
  expect(await inList(list)).toEqual(
    expect.arrayContaining(['Third video appears', 'First video glides']),
  )
})

test('lets the parts of the page give way to each other', async () => {
  await open()
  await download(page, 'works_00001')
  await expect(lastDownload(page)).toContainText('Saved and checked')
  await addToQueue(page, 'works_00002')
  await slowDown()
  await lastDownload(page).getByRole('button', { name: 'Close' }).click()
  await expect(lastDownload(page)).toHaveCount(0)
  const glides = page
    .getByRole('region', { name: 'Next' })
    .locator('..')
    .evaluate((part) => part.getAnimations().map(({ id }) => id))
  expect(await glides).toContain('glides')
})

test('runs a line while Grabmux reads, but not without motion', async () => {
  await open()
  await pasteLink(page, linkOf('later_00001'))
  await expect(panel(page)).toContainText('Reading the video')
  expect(await moving()).toContain('runs')
  await expect(videoTitle(page)).toHaveText('Slow video')
  expect(await moving()).not.toContain('runs')
  await closePanel(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await pasteLink(page, linkOf('later_00002'))
  await expect(panel(page)).toContainText('Reading the video')
  await expect(page.locator('.runs')).toBeHidden()
})

test('glides from one report of a download to the next', async () => {
  await open()
  await fakeStart(app, { ok: true, jobId: 'job', warnings: [] })
  await download(page, 'works_00001')
  const bar = page.getByRole('progressbar')
  const report = async (percent: number | null) => {
    const facts = { step: 'video', percent, bytesPerSecond: null, secondsLeft: null } as const
    await app.evaluate(({ BrowserWindow }, progress) => {
      const event = { type: 'progress', jobId: 'job', progress }
      BrowserWindow.getAllWindows()[0]!.webContents.send('download:event', event)
    }, facts)
    // The number is exact at once.
    if (percent !== null)
      await expect(bar).toHaveAttribute('aria-valuenow', `${Math.floor(percent)}`)
    else await expect(bar).not.toHaveAttribute('aria-valuenow')
    return gliding()
  }
  const gliding = () =>
    now(page).evaluate((card) => {
      const all = card.getAnimations({ subtree: true })
      return all.filter((one) => one instanceof CSSTransition).length
    })
  // The coloured part, the picture in it and the line.
  expect(await report(40)).toBe(3)
  await expect.poll(gliding).toBe(0)
  expect(await report(40.1)).toBe(0)
  // It starts again.
  expect(await report(3)).toBe(0)
  expect(await report(null)).toBe(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await report(50)).toBe(0)
})

/** What changes softly inside a part of the page. */
const changing = (part: ReturnType<typeof button>) =>
  part.evaluate((one) => {
    const all = one.getAnimations({ subtree: true })
    return all.flatMap((change) =>
      change instanceof CSSTransition ? change.transitionProperty : [],
    )
  })

test('lets a switch slide and a choice change its colours', async () => {
  await open()
  await openSettings(page, 'Saving', 'Quality')
  await slowDown()
  const choice = page.locator('label', { has: page.getByRole('radio', { name: 'MKV' }) })
  // The line around it unfolds just as slowly, and the keyboard reaches the choice already.
  await choice.getByRole('radio').press('Space')
  await expect(choice.getByRole('radio')).toBeChecked()
  expect(await changing(choice)).toEqual(expect.arrayContaining(['background-color', 'color']))
  await press('Internet')
  const control = page.getByRole('switch').first()
  const track = page.locator('span:has(> [role=switch])').first()
  const wasOn = await control.isChecked()
  await control.click({ force: true })
  await expect(control).toBeChecked({ checked: !wasOn })
  expect(await changing(track)).toContain('translate')
  // What is pointed at changes its colours and nothing else.
  await button(page, 'Lists').hover()
  // It begins with the next picture of the window.
  const colours = ['background-color', 'color']
  await expect
    .poll(() => changing(button(page, 'Lists')).then((all) => all.sort()))
    .toEqual(colours)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await control.click({ force: true })
  await expect(control).toBeChecked({ checked: wasOn })
  expect(await changing(track)).toEqual([])
})

test('lets a picture appear when it is loaded', async () => {
  await open()
  let send = () => {}
  const isAsked = new Promise<void>((asked) => {
    void page.route('https://i.ytimg.com/**', async (route) => {
      asked()
      await new Promise<void>((resolve) => (send = resolve))
      const body = '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"/>'
      await route.fulfill({ body, contentType: 'image/svg+xml' })
    })
  })
  await pasteLink(page, linkOf('works_00001'))
  await isAsked
  await slowDown()
  const picture = panel(page).locator('img').first()
  await expect(picture).toHaveCSS('opacity', '0')
  send()
  await expect.poll(() => changing(picture)).toEqual(['opacity'])
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(picture).toHaveCSS('opacity', '1')
})

test('lets the page give way to news that go, and to choices that open', async () => {
  await open()
  await slowDown()
  const gliding = () =>
    page
      .locator('main')
      .evaluate((main) => main.getAnimations({ subtree: true }).some((one) => one.id === 'glides'))
  // On a slow PC the page may still settle after the start.
  await expect.poll(gliding).toBe(false)
  await press('I understand')
  await expect(button(page, 'I understand')).toHaveCount(0)
  expect(await gliding()).toBe(true)
  // The field for a link works while the page still moves.
  await pasteLink(page, linkOf('works_00001'))
  await panel(page)
    .getByRole('button', { name: /^Options/ })
    .click({ force: true })
  await panel(page)
    .getByRole('button', { name: /^File type/ })
    .click({ force: true })
  await press('Show all versions')
  await expect(page.getByRole('list', { name: 'All versions' })).toBeVisible()
  expect(await moving()).toContain('unfolds')
})
