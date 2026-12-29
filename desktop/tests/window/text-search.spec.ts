import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import {
  button,
  download,
  goHome,
  openSettings,
  panel,
  savedTiles,
  saveTo,
  useMenu,
} from './screen'

// The real window and backend. Only yt-dlp is replaced.

const srt = (...lines: [from: string, to: string, words: string][]) =>
  lines.map(([from, to, words], i) => `${i + 1}\n${from} --> ${to}\n${words}\n`).join('\n')
let app: ElectronApplication
let page: Page
let profile: string
let folder: string
let programs: string

test.beforeEach(async () => {
  profile = newProfile()
  folder = newProfile()
  programs = fakeEngine(join(profile, 'fake'), {
    says_000001: {
      title: 'Birds of the valley',
      subtitles: {
        en: srt(
          ['00:00:00,500', '00:00:01,000', 'The red kites are back.'],
          ['00:00:06,000', '00:00:08,000', 'They nest in oaks.'],
          ['00:01:30,000', '00:01:33,000', 'A kite needs wind.'],
        ),
      },
    },
    urdu_000001: { title: 'Kitchen', automaticCaptions: { 'ur-orig': 'آج ہم سالن بنائیں گے' } },
    refused_001: { title: 'Kites refused', subtitles: { en: null } },
    silent_0001: { title: 'Quiet hills' },
  })
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
  await saveTo(app, page, folder)
})
test.afterEach(() => app.close())

const field = () => page.getByRole('textbox', { name: 'Video link' })
const inText = () => page.getByRole('group', { name: 'In the text' })

async function save(...ids: string[]): Promise<void> {
  for (const [index, id] of ids.entries()) {
    await download(page, id)
    await expect(await savedTiles(page)).toHaveCount(index + 1)
  }
}
/** The text comes behind the download. */
async function find(words: string, count: number): Promise<void> {
  await expect(async () => {
    await field().fill('')
    await field().fill(words)
    await expect(inText().getByRole('heading', { level: 3 })).toHaveCount(count, { timeout: 1000 })
  }).toPass()
}

test('finds what is said, below the titles, and plays the video from there', async () => {
  await save('says_000001', 'refused_001', 'silent_0001', 'urdu_000001')
  await find('kite', 1)
  await expect(page.getByRole('group', { name: 'Saved videos with these words' })).toContainText(
    'Kites refused',
  )
  const places = inText().getByRole('menuitem', { name: /^Open at/ })
  await expect(places).toHaveText([
    '0:00The red kites are back. They nest in oaks.',
    '1:30A kite needs wind.',
  ])
  await expect(places.last().locator('mark')).toHaveText('kite')
  await expect(inText()).not.toContainText('Automatic captions')

  // With the keyboard too.
  await find('"nest in oaks"', 1)
  await field().press('ArrowDown')
  await expect(places).toBeFocused()
  // The file ends before that place, and then begins again. So only its first jump counts.
  await page.evaluate(() => {
    const jumps: number[] = []
    Object.assign(globalThis, { jumps })
    const note = ({ target }: Event) => jumps.push((target as HTMLVideoElement).currentTime)
    document.addEventListener('seeking', note, true)
  })
  const jumps = () => page.evaluate(() => (globalThis as unknown as { jumps: number[] }).jumps)
  await places.press('Enter')
  await expect(page.getByRole('heading', { name: 'Birds of the valley' })).toBeVisible()
  await expect.poll(async () => (await jumps())[0]).toBeGreaterThanOrEqual(3)
})

test('finds words from right to left, and marks automatic captions', async () => {
  await save('urdu_000001')
  await find('سالن', 1)
  await expect(inText()).toContainText('Kitchen')
  await expect(inText()).toContainText('Automatic captions')
  await expect(inText().locator('mark')).toHaveText('سالن')
  // Without the file there is still the text, also without internet.
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
  rmSync(programs, { recursive: true, force: true, maxRetries: 5 })
  await page.reload()
  await find('سالن', 1)
  await inText()
    .getByRole('menuitem', { name: /^Open at/ })
    .click()
  await expect(panel(page).getByRole('searchbox', { name: 'Search the text' })).toHaveValue('سالن')
  await expect(panel(page).getByRole('list', { name: 'Text' })).toContainText('سالن')
  await expect(panel(page).getByRole('button', { name: /^Watch from/ })).toHaveCount(0)
})

test('keeps nothing when it is switched off, and adds the texts later', async () => {
  const line = () => page.getByRole('region', { name: 'Text of saved videos', exact: true })
  await openSettings(page, 'Saving', 'Text of saved videos')
  await line().getByRole('switch').click()
  await goHome(page)
  await save('says_000001', 'silent_0001')
  await find('oaks', 0)

  await openSettings(page, 'Saving', 'Text of saved videos')
  await expect(line()).toContainText('Off')
  await line().getByRole('switch').click()
  await expect(line()).toContainText('2 videos saved before have no text here')
  await expect(line()).toContainText('up to 4 times')
  await button(page, 'Add the text of 2 videos').click()
  // There is a pause between two videos.
  await expect(line()).toContainText('On, 1 video', { timeout: 20_000 })
  await expect(button(page, 'Add the text of 2 videos')).toHaveCount(0)
  await goHome(page)
  await find('oaks', 1)

  await openSettings(page, 'Saving', 'Text of saved videos')
  await line().getByRole('switch').click()
  await button(page, 'Delete the texts').click()
  await expect(line()).not.toContainText('are still here')
  await goHome(page)
  await find('oaks', 0)
})

test('forgets the text with the video', async () => {
  await save('says_000001')
  await find('oaks', 1)
  await field().fill('')
  await page.keyboard.press('Escape')
  await useMenu(page, 'Birds of the valley', 'Remove from list')
  await find('oaks', 0)
})
