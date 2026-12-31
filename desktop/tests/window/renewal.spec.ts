import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test, type ElectronApplication } from '@playwright/test'
import { launchApp, newProfile } from './launch'
import { openPart, openSettings } from './screen'

// When Grabmux renews is tested in unit/engines/renewal.test.ts. Here, the engine is played.
const LINE = 'There is a new version of the download engine.'

/** The newer version is there from the start. The first installation fails if there is a problem. */
const play = (app: ElectronApplication, problem: string | null = null) =>
  app.evaluate(({ ipcMain }, problem) => {
    const record = globalThis as { asked?: string[] }
    record.asked = []
    let version = '2026.12.12'
    let isOffered = true
    const status = (problem: string | null) => ({
      engines: [
        { name: 'yt-dlp', installed: version, update: null, previous: null },
        { name: 'deno', installed: '2.9.9', update: null, previous: null },
      ],
      channel: 'stable',
      isChecking: false,
      checkedAt: 1_798_000_000_000,
      bytes: 60 * 1024 ** 2,
      renewed: [
        { name: 'yt-dlp', version: '2026.12.12', at: Date.now(), isBad: false },
        { name: 'deno', version: '2.9.10', at: Date.now(), isBad: true },
      ],
      isOffered,
      problem,
    })
    for (const name of ['get', 'check', 'install']) {
      ipcMain.removeHandler(`engines:${name}`)
      ipcMain.handle(`engines:${name}`, () => {
        record.asked!.push(name)
        if (name !== 'install') return status(null)
        if (!problem) [version, isOffered] = ['2026.12.27', false]
        return status(problem)
      })
    }
  }, problem)
const asked = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { asked?: string[] }).asked)

async function start(problem: string | null = null) {
  const profile = newProfile()
  const first = await launchApp(profile)
  await (await first.firstWindow()).evaluate(() => window.grabmux.setSettings({ noticeRead: true }))
  await first.close()
  // Something is saved already, and no hint is due.
  const database = new DatabaseSync(join(profile, 'grabmux.db'))
  database.exec(`INSERT INTO downloads (video_id, title, quality, file_path, finished_at, duration_seconds)
    VALUES ('works_00001', 'Kites', '{"kind":"best"}', 'C:\\Kites.mp4', '2026-01-01T00:00:00.000Z', 60)`)
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('guide', ?)")
    .run(JSON.stringify({ seen: '99.0.0' }))
  database.close()
  const app = await launchApp(profile)
  const page = await app.firstWindow()
  await play(app, problem)
  await page.reload()
  const line = page.getByRole('region', { name: 'Download engine' })
  const comeBack = async () => {
    await openPart(page, 'Downloading')
    await openPart(page, 'Saved')
  }
  return { app, page, line, comeBack }
}

test('asks once when the page opens, and renews by itself after a yes', async () => {
  const { app, page, line, comeBack } = await start()
  try {
    await expect.poll(async () => (await asked(app))?.includes('get')).toBe(true)
    // It never moves what the user is about to press.
    await expect(line).toHaveCount(0)
    await comeBack()
    await expect(line).toContainText(LINE)
    await line.getByRole('button', { name: 'Always do this' }).click()
    await expect(line).toHaveCount(0)
    const settings = await page.evaluate(() => window.grabmux.getSettings())
    expect(settings).toMatchObject({ renewsItself: true, renewalOffered: true })
    await comeBack()
    await expect(line).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('updates once from the line, and stays off', async () => {
  const { app, page, line, comeBack } = await start()
  try {
    await expect.poll(async () => (await asked(app))?.includes('get')).toBe(true)
    await comeBack()
    await line.getByRole('button', { name: 'Update' }).click()
    await expect(line).toHaveCount(0)
    expect(await asked(app)).toContain('install')
    const settings = await page.evaluate(() => window.grabmux.getSettings())
    expect(settings).toMatchObject({ renewsItself: false, renewalOffered: true })
  } finally {
    await app.close()
  }
})

test('says in the line why an update failed', async () => {
  const problem = 'The update could not be installed.'
  const { app, line, comeBack } = await start(problem)
  try {
    await expect.poll(async () => (await asked(app))?.includes('get')).toBe(true)
    await comeBack()
    await line.getByRole('button', { name: 'Update' }).click()
    await expect(line).toContainText(problem)
    await expect(line.getByRole('button')).toHaveText(['Close'])
    await line.getByRole('button', { name: 'Close' }).click()
    await expect(line).toHaveCount(0)
  } finally {
    await app.close()
  }
})

test('asks once whether failed videos are tried again after an update', async () => {
  const { app, page, comeBack } = await start()
  try {
    await app.evaluate(({ ipcMain }) => {
      const record = globalThis as { answers?: unknown[]; counted?: number }
      record.answers = []
      record.counted = 0
      ipcMain.removeHandler('engines:get')
      ipcMain.handle('engines:get', () => Promise.reject(new Error('Not asked here')))
      ipcMain.removeHandler('failed:count-again')
      ipcMain.handle('failed:count-again', () => {
        record.counted! += 1
        return 2 - record.answers!.length
      })
      ipcMain.removeHandler('failed:try-again')
      ipcMain.handle('failed:try-again', (_, answer) => void record.answers!.push(answer))
    })
    await page.reload()
    const line = page.getByRole('region', { name: 'Failed videos' })
    const counted = () => app.evaluate(() => (globalThis as { counted?: number }).counted)
    await expect.poll(counted).toBe(1)
    // It never moves what the user is about to press.
    await expect(line).toHaveCount(0)
    await comeBack()
    await expect(line).toContainText('2 videos failed before this update. Try them again?')
    await line.getByRole('button', { name: 'Close' }).click()
    await expect(line).toHaveCount(0)
    await comeBack()
    await comeBack()
    await expect(line).toContainText('1 video failed before this update. Try it again?')
    await line.getByRole('button', { name: 'Try again' }).click()
    await expect(line).toHaveCount(0)
    expect(await app.evaluate(() => (globalThis as { answers?: unknown[] }).answers)).toEqual([
      { isWanted: false },
      { isWanted: true },
    ])
  } finally {
    await app.close()
  }
})

test('has a switch in Settings, and says what happened without the user', async () => {
  const { app, page } = await start()
  try {
    await openSettings(page, 'App', 'Updates and versions')
    const part = page.getByRole('region', { name: 'Keep downloads working by itself' })
    await expect(part).toContainText(
      'Grabmux then renews yt-dlp and Deno, the programs that download, without asking, and tries failed videos once more. This loads up to 60 MB each time. Grabmux itself still asks before each update.',
    )
    await expect(page.getByText('yt-dlp was renewed today.')).toBeVisible()
    await expect(
      page.getByText('Version 2.9.10 of Deno did not work here, so the one before stays.'),
    ).toBeVisible()
    const control = part.getByRole('switch')
    await expect(control).not.toBeChecked()
    await control.click()
    await expect(control).toBeChecked()
    // What is there already is not left for tomorrow.
    await expect.poll(async () => (await asked(app))?.includes('check')).toBe(true)
  } finally {
    await app.close()
  }
})
