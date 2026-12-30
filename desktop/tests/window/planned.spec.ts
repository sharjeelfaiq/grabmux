import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type ElectronApplication, type Page } from '@playwright/test'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { serveStreams } from '../engine/local-stream'
import { ffmpeg, ffprobe } from '../engine/local-video'
import { linkOf } from './fake-details'
import { fakeEngine, type Behaviour } from './fake-engine'
import { listen } from './heard'
import { launchApp, newProfile } from './launch'
import { pasteLink } from './paste'
import { button, lastDownload, now, panel, queueRows, savedTiles, saveTo, unfold } from './screen'

// When Grabmux looks is in tests/unit/live/planned-streams.test.ts. Here are the window and the programs.
const HOUR = 60 * 60 * 1000
let profile: string
let folder: string
let app: ElectronApplication
let page: Page
async function open(programs: string) {
  app = await launchApp(profile, [], programs)
  page = await app.firstWindow()
}
test.beforeEach(() => {
  profile = newProfile()
  folder = newProfile()
})
test.afterEach(() => app.close().catch(() => undefined))
const list = () => page.getByRole('region', { name: 'Planned' })

/** The stand-in for yt-dlp, whose videos can change while the app runs. */
function engine(videos: Record<string, Behaviour>) {
  const here = join(newProfile(), 'engine')
  const programs = fakeEngine(here, videos)
  const change = (videos: Record<string, Behaviour>) =>
    writeFileSync(join(here, 'videos.json'), JSON.stringify(videos))
  return { programs, change }
}
const planned = (at: number, isPremiere = false): Behaviour => ({
  title: 'Kites over the hill',
  planned: {
    at,
    text: `[youtube] works_00001: ${isPremiere ? 'Premieres in 2 hours' : 'This live event will begin in 2 hours.'}`,
  },
})

test('shows when a stream starts, waits for it and can be told not to', async () => {
  await open(engine({ works_00001: planned(Date.now() + 2 * HOUR) }).programs)
  await pasteLink(page, linkOf('works_00001'))
  await expect(panel(page)).toContainText('This video has not started yet')
  await expect(panel(page)).toContainText(/It starts (today|tomorrow) at \d/)
  await button(page, 'Wait and record').click()
  await expect(panel(page)).toHaveCount(0)
  await unfold(page, 'Planned')
  await expect(list()).toContainText('Kites over the hill')
  await expect(list()).toContainText('Grabmux records it from its start')
  await expect(list()).toContainText('Keep Grabmux open and the PC switched on')

  // It does not stand in the way of anything else.
  await expect(queueRows(page)).toHaveCount(0)
  await list().getByRole('button', { name: 'Stop waiting: Kites over the hill' }).click()
  await expect(list()).toHaveCount(0)
})

test('says after a restart that it missed the start, and opens the video', async () => {
  const { programs, change } = engine({ works_00001: planned(Date.now() - HOUR) })
  await open(programs)
  await page.evaluate(
    (startsAt) =>
      grabmux.waitForPlanned({
        ...{ videoId: 'works_00001', title: 'Kites over the hill' },
        ...{ startsAt, isPremiere: false },
      }),
    Date.now() - HOUR,
  )
  await app.close()
  change({ works_00001: { title: 'Kites over the hill' } })
  await open(programs)
  await unfold(page, 'Planned')
  await expect(list()).toContainText('Grabmux missed it')
  await expect(list()).toContainText('or Grabmux was closed')
  await list().getByRole('button', { name: 'Open: Kites over the hill' }).click()
  await expect(list()).toHaveCount(0)
  await expect(panel(page).getByRole('button', { name: /^Download/ })).toBeEnabled()
})

test('saves a premiere when it is published, also with a hidden window', async () => {
  const { programs, change } = engine({ works_00001: planned(Date.now() + HOUR, true) })
  await open(programs)
  await saveTo(app, page, folder)
  await pasteLink(page, linkOf('works_00001'))
  await expect(panel(page)).toContainText(/Its premiere is (today|tomorrow) at/)
  await button(page, 'Save when it is published').click()
  await unfold(page, 'Planned')
  await expect(list()).toContainText('Grabmux saves it when it is published')

  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize())
  // The premiere is over in the meantime.
  change({ works_00001: { title: 'Kites over the hill' } })
  await page.evaluate(
    (startsAt) =>
      grabmux.waitForPlanned({
        ...{ videoId: 'works_00001', title: 'Kites over the hill' },
        ...{ startsAt, isPremiere: true },
      }),
    Date.now() - HOUR,
  )
  const saved = ['Kites over the hill [works_00001].mp4']
  await expect.poll(() => readdirSync(folder), { timeout: 30_000 }).toEqual(saved)
  await app.evaluate(({ BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0]!
    if (window.isVisible()) throw new Error('It came back by itself')
    window.restore()
    window.show()
  })
  await expect(await savedTiles(page)).toHaveCount(1)
  await expect(list()).toHaveCount(0)
  expect(readdirSync(folder)).toEqual(saved)
})

test('records a stream by itself when it starts, also after its start was moved', async () => {
  test.setTimeout(120_000)
  const vendor = join(import.meta.dirname, '../../vendor')
  const media = join(newProfile(), 'stream')
  mkdirSync(media, { recursive: true })
  const streams = await serveStreams(media)
  const keep = await keepPlayers({ cache: join(media, 'cache'), plugins: join(media, 'plugins') })
  const infoFile = join(media, 'info.json')
  const live = streams.open('kites', ['picture', 'sound'])
  // Its start is moved once.
  const at = Math.ceil(Date.now() / 1000) + 20
  const later = { live_status: 'is_upcoming', release_timestamp: at, formats: [] }
  writeFileSync(infoFile, JSON.stringify({ ...live, ...later }))
  const version = 'test'
  const path = join(vendor, 'yt-dlp', 'yt-dlp.exe')
  await open(
    JSON.stringify({
      ytDlp: { path, version, keep, leadingArgs: ['--load-info-json', infoFile] },
      js: { path: join(vendor, 'deno', 'deno.exe'), version },
      ffmpeg: { path: ffmpeg, version },
      ffprobe: { path: ffprobe, version },
    }),
  )
  await saveTo(app, page, folder)
  const heard = await listen(page)
  await page.evaluate(() =>
    grabmux.waitForPlanned({
      ...{ videoId: 'localvid_01', title: 'A stream', isPremiere: false },
      startsAt: Date.now() - 1000,
    }),
  )
  await expect
    .poll(async () => (await page.evaluate(() => grabmux.getQueue())).planned?.[0]?.startsAt, {
      timeout: 30_000,
    })
    .toBe(at * 1000)
  await unfold(page, 'Planned')
  await expect(list()).toContainText('It starts')
  writeFileSync(infoFile, JSON.stringify(live))

  const recording = page.getByRole('region', { name: 'Recording now' })
  await expect(recording).toContainText(/Recording, .* so far/, { timeout: 60_000 })
  await expect(list()).toHaveCount(0)
  // A sound at the start would be heard in the middle of the stream.
  expect(await heard()).toEqual([])
  await recording.getByRole('button', { name: 'Stop and save' }).click()
  await expect(lastDownload(page)).toContainText('Saved and checked', { timeout: 40_000 })
  await expect.poll(heard).toEqual(['saved'])
  expect(readdirSync(folder)).toEqual([expect.stringMatching(/^A stream .*\[localvid_01\]\.mp4$/)])
  await expect(now(page)).toHaveCount(0)
  streams.server.closeAllConnections()
  streams.server.close()
})
