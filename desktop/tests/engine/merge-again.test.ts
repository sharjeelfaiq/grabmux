import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, onTestFinished } from 'vitest'
import { Backend } from '@shared/backend/backend'
import { openDatabase } from '../../src/main/database/open-database'
import { SettingsStore } from '@shared/backend/database/settings'
import type { DownloadEvent, StartReply } from '../../../shared/src/api'
import type { QualityChoice } from '../../../shared/src/facts/video/quality'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

let root: string
let local: LocalVideo
let tooShort: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-merge-'))
  local = await serveLocalVideo(join(root, 'server'))
  // YouTube promises 9 seconds and sends 3, so the check fails.
  tooShort = await serveLocalVideo(join(root, 'short server'), (info) => (info.duration = 9))
})
afterAll(() => {
  local.server.close()
  tooShort.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

async function createBackend(name: string, video: LocalVideo) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const events: DownloadEvent[] = []
  const engine = { programs: video.programs }
  const awake: boolean[] = []
  const backend = new Backend({
    ...testOptions,
    programs: () => Promise.resolve(engine.programs),
    settings: new SettingsStore(openDatabase(':memory:'), saveFolder),
    logFolder: join(root, 'logs'),
    send: (event) => events.push(event),
    keepAwake: (hasWork) => awake.push(hasWork),
  })
  onTestFinished(() => backend.stopEverything())
  await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  const ended = async (reply: StartReply) => {
    if (!reply.ok) throw new Error(reply.message)
    const last = () => events.findLast((e) => e.jobId === reply.jobId && e.type !== 'progress')
    await expect.poll(last, { timeout: 90_000 }).toBeDefined()
    return last()!
  }
  const start = (quality: QualityChoice) =>
    backend['download:start']({ videoId: 'localvid_01', quality })
  return { backend, engine, saveFolder, awake, ended, start }
}

/** Both streams arrive, and then the merge fails. */
async function failToMerge(name: string) {
  const parts = await createBackend(name, local)
  const { engine, start, ended, saveFolder } = parts
  const script = join(root, `${name}.mjs`)
  const from = (file: string) => JSON.stringify(join(root, 'server', file))
  writeFileSync(
    script,
    `import { copyFileSync } from 'node:fs'
     copyFileSync(${from('vp9.webm')}, 'video.f243.webm')
     copyFileSync(${from('opus.webm')}, 'video.f251.webm')
     console.error('ERROR: Postprocessing: Conversion failed!')
     process.exitCode = 1`,
  )
  const ytDlp = { path: process.execPath, version: '1', leadingArgs: [script] }
  engine.programs = { ...local.programs, ytDlp }
  const failed = await ended(await start({ kind: 'best' }))
  expect(failed).toMatchObject({
    type: 'failed',
    failure: { kind: 'merge' },
    canMergeAgain: true,
  })
  const [workFolder = ''] = readdirSync(saveFolder)
  return { ...parts, jobId: failed.jobId, workFolder: join(saveFolder, workFolder) }
}

it('makes the video from the streams it already has', async () => {
  const { backend, jobId, ended, saveFolder, awake } = await failToMerge('success')
  local.requests.length = 0
  awake.length = 0
  const again = await ended(await backend['download:merge-again']({ jobId }))
  expect(again).toMatchObject({ type: 'finished' })
  // Merging alone also keeps the PC awake.
  expect(awake).toEqual([true, false])
  expect(local.requests).toEqual([])
  expect(readdirSync(saveFolder)).toEqual(['Local clip [localvid_01].mkv'])
  expect(await backend['download:merge-again']({ jobId })).toMatchObject({
    ok: false,
    problem: 'files-missing',
  })
})

it('offers the same again after a second failure, and can delete the streams', async () => {
  const { backend, jobId, workFolder, ended, saveFolder } = await failToMerge('second failure')
  writeFileSync(join(workFolder, 'video.f251.webm'), 'damaged')
  const again = await ended(await backend['download:merge-again']({ jobId }))
  expect(again).toMatchObject({ failure: { kind: 'merge' }, canMergeAgain: true })
  // The first job is over, so only the newest one can be used.
  await backend['download:delete-files']({ jobId })
  expect(readdirSync(saveFolder)).toHaveLength(1)

  copyFileSync(join(root, 'server', 'opus.webm'), join(workFolder, 'video.f251.webm'))
  await backend['download:delete-files']({ jobId: again.jobId })
  expect(readdirSync(saveFolder)).toEqual([])
})

it('keeps both streams when the check fails, and checks again', async () => {
  const { backend, start, ended } = await createBackend('check', tooShort)
  const first = await ended(await start({ kind: 'best' }))
  expect(first).toMatchObject({ failure: { kind: 'check' }, canMergeAgain: true })
  const again = await ended(await backend['download:merge-again']({ jobId: first.jobId }))
  expect(again).toMatchObject({ failure: { kind: 'check' }, canMergeAgain: true })
})

it('keeps nothing when there is only one stream', async () => {
  const { start, ended, saveFolder } = await createBackend('audio', tooShort)
  const failed = await ended(await start({ kind: 'audio' }))
  expect(failed).toMatchObject({ failure: { kind: 'check' }, canMergeAgain: false })
  expect(readdirSync(saveFolder)).toEqual([])
})
