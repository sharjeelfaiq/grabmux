import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { linkOf } from './fake-details'
import { fakeEngine } from './fake-engine'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { addToQueue, button, download, openPart, panel, savedTiles, saveTo, showOptions } from './screen'
const OUT = 'D:/code/_tmp/m3/pc-trial'
const NAMES = ['Kites over the harbour', 'How a lighthouse lens is made', 'Night train through the Alps', 'Baking bread in a clay oven', 'A year on the coast path', 'Repairing an old wooden boat']
const HANG = ['Building the Webb telescope', 'Riding the coast road at dawn', 'Birds of the river delta', 'The bridge that is rebuilt every year']
for (const theme of ['light', 'dark'] as const) test(theme, async () => {
  test.setTimeout(100_000)
  const profile = newProfile()
  const engine = fakeEngine(join(profile, 'fake'), Object.fromEntries([...NAMES.map((title, i) => [`works_0000${i + 1}`, { title }]), ...HANG.map((title, i) => [`hangs_0000${i + 1}`, { title, download: 'hang' }]), ['subtitled01', { title: 'Birds of prey', subtitles: { en: 'Hello' } }]]) as never)
  const app = await launchApp(profile, [], engine)
  const page = await app.firstWindow()
  page.setDefaultTimeout(8000)
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 800))
  const shot = async (name: string) => { await page.waitForTimeout(250); await page.screenshot({ path: `${OUT}/${name}-${theme}.png` }) }
  await saveTo(app, page, newProfile())
  await button(page, 'I understand').click().catch(() => undefined)
  for (const i of NAMES.keys()) { await download(page, `works_0000${i + 1}`); await expect(await savedTiles(page)).toHaveCount(i + 1, { timeout: 20_000 }) }
  await shot('saved')
  await pasteLink(page, linkOf('subtitled01')); await expect(panel(page)).toContainText('Birds of prey'); await shot('panel')
  await showOptions(page); await shot('options')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await download(page, 'hangs_00001'); await page.waitForTimeout(1500); await addToQueue(page, 'hangs_00002', 'hangs_00003', 'hangs_00004'); await openPart(page, 'Downloading'); await shot('downloading')
  await button(page, 'Settings').click(); await shot('settings')
  await page.locator('main [aria-expanded=false]').nth(1).click(); await shot('settings-open')
  await app.close().catch(() => undefined)
})
