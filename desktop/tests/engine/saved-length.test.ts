import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { HistoryStore } from '@shared/backend/database/history'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Job } from '@shared/backend/downloads/job'
import { runJob } from '@shared/backend/downloads/run-job'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { parseDetails } from '@shared/backend/video/parse-details'
import type { DownloadEvent } from '@shared/api'
import { USUAL_NAMING } from '@shared/facts/files/naming'
import type { QualityChoice } from '@shared/facts/video/quality'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { look, SECONDS, serveMinute } from './local-minute'
import type { LocalVideo } from './local-video'

// The video has 60 seconds, and the site says something else. See real-length.test.ts for the check itself.
let root: string
let local: LocalVideo
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-saved-length-'))
  local = await serveMinute(join(root, 'server'))
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

it('shows the real length in Saved and in the details beside the video', async () => {
  const wrong = await serveMinute(join(root, 'wrong server'))
  onTestFinished(() => void wrong.server.close())
  const info = JSON.parse(wrong.infoJson) as Record<string, unknown>
  // The programs read this file, as they read the page of a site.
  writeFileSync(join(root, 'wrong server', 'info.json'), JSON.stringify({ ...info, duration: 67 }))
  const saveFolder = join(root, 'saved')
  mkdirSync(saveFolder)
  const database = openDatabase(':memory:')
  const history = new HistoryStore(database)
  const events: DownloadEvent[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(wrong.programs),
    settings: new SettingsStore(database, saveFolder),
    history,
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
  })
  onTestFinished(() => backend.stopEverything())
  const read = await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  expect(read).toMatchObject({ video: { durationSeconds: 67 } })
  const quality: QualityChoice = { kind: 'best', extras: ['details'] }
  const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
  if (!reply.ok) throw new Error(reply.message)
  await expect
    .poll(() => events.some(({ type }) => type === 'finished'), { timeout: 90_000 })
    .toBe(true)
  const [saved] = history.list()
  expect(Math.round(saved?.durationSeconds ?? 0)).toBe(SECONDS)
  const details = readdirSync(saveFolder).find((name) => name.endsWith('.json')) ?? ''
  const { seconds } = JSON.parse(readFileSync(join(saveFolder, details), 'utf8')) as {
    seconds: number
  }
  expect(Math.round(seconds)).toBe(SECONDS)
})

it('begins a new try with what the site says, so that the last chapter keeps its end', async () => {
  const chapters = [
    { number: '01', title: 'One', startSeconds: 0, endSeconds: 30 },
    { number: '02', title: 'Two', startSeconds: 30, endSeconds: 55 },
  ]
  const quality: QualityChoice = { kind: 'best' }
  const read = parseDetails(local.infoJson)
  if (read.status !== 'ok') throw new Error('The details cannot be read')
  const job: Job = {
    details: { ...read.details, durationSeconds: 55 },
    infoJson: local.infoJson,
    quality,
    settings: downloadSettings(quality, [180]),
    split: { chapters, keepsWhole: false },
    saveFolder: join(root, 'two tries'),
    naming: USUAL_NAMING,
  }
  mkdirSync(job.saveFolder)
  for (let tries = 0; tries < 2; tries++) {
    const { run, stopReports } = runJob(job, {
      programs: local.programs,
      options: {
        programs: () => Promise.resolve(local.programs),
        renewal: { instead: () => Promise.resolve(undefined) },
        keeping: { hearing: () => undefined } as never,
      },
      log: { write: () => undefined } as never,
      speedLimit: undefined,
      pieces: 1,
      onRefused: () => undefined,
      readAgain: () => Promise.resolve(undefined),
      onProgress: () => undefined,
      onWorkFolder: () => undefined,
      onPlaced: () => undefined,
    })
    const result = await run.result
    stopReports()
    if (result.status !== 'saved') throw new Error(JSON.stringify(result))
    expect(result.files?.map(({ file }) => look(file).seconds)).toEqual([30, 30])
    expect(Math.round(job.realSeconds ?? 0)).toBe(SECONDS)
    expect(job.details.durationSeconds).toBe(55)
  }
})
