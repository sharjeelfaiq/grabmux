import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { failureMessage } from '@shared/facts/problems/failures'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { keepPrograms, type Programs } from '@shared/backend/engines/programs'
import { linkTo } from '@shared/facts/sites/video-link'
import { openDatabase } from '../../src/main/database/open-database'
import { EngineStore } from '../../src/main/engines/store'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

// The real yt-dlp and Deno in the folder where Grabmux keeps them, deleted while it is open.
const vendor = join(import.meta.dirname, '../../vendor')
let root: string
let local: LocalVideo
let data: string
let bundled: string
let backend: Backend
let ends: DownloadEvent[]
/** Called each time after the programs were looked up, so before one of them is used. */
let afterLoad: (programs: Programs) => void

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-broken-'))
  local = await serveLocalVideo(join(root, 'server'))
  bundled = join(root, 'bundled')
  for (const name of ['yt-dlp', 'deno', 'ffmpeg']) {
    cpSync(join(vendor, name), join(bundled, name), { recursive: true })
  }
}, 120_000)
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

let round = 0
beforeEach(async () => {
  round++
  data = join(root, `data-${round}`)
  const saveFolder = join(root, `saved-${round}`)
  mkdirSync(saveFolder)
  afterLoad = () => undefined
  ends = []
  const store = new EngineStore({ bundled, data })
  const kept = keepPrograms(() => store.prepare())
  const settings = new SettingsStore(openDatabase(':memory:'), saveFolder)
  backend = new Backend({
    ...testOptions,
    settings,
    logFolder: join(root, 'logs'),
    programs: async () => {
      const programs = await kept.load()
      afterLoad(programs)
      const { leadingArgs } = local.programs.ytDlp
      return { ...programs, ytDlp: { ...programs.ytDlp, leadingArgs } }
    },
    send: (event) => {
      if (event.type !== 'progress') ends.push(event)
    },
  })
  await kept.load()
})

const fileOf = (name: 'yt-dlp' | 'deno') => {
  const [version] = readdirSync(join(data, name))
  return join(data, name, version!, `${name}.exe`)
}
const read = () => backend['video:details']({ text: linkTo('localvid_01') })
async function save(beforeStart = () => undefined as void) {
  const details = await read()
  if (details.status !== 'ok') throw new Error(JSON.stringify(details))
  beforeStart()
  const started = await backend['download:start']({
    videoId: details.video.id,
    quality: { kind: 'best' },
  })
  if (!started.ok) throw new Error(JSON.stringify(started))
  await expect.poll(() => ends.length, { timeout: 60_000 }).toBe(1)
  return ends[0]!
}

it('repairs yt-dlp and Deno before the next video, without a new start', async () => {
  rmSync(fileOf('yt-dlp'))
  rmSync(fileOf('deno'))
  expect(await save()).toMatchObject({ type: 'finished' })
  expect([fileOf('yt-dlp'), fileOf('deno')]).toHaveLength(2)
}, 120_000)

it('repairs a damaged yt-dlp', async () => {
  writeFileSync(fileOf('yt-dlp'), 'This is no program.')
  expect(await save()).toMatchObject({ type: 'finished' })
}, 120_000)

it('tries once more when it goes away at the last moment', async () => {
  const goesOnce = () => {
    afterLoad = ({ ytDlp }) => {
      afterLoad = () => undefined
      rmSync(ytDlp.path)
    }
  }
  goesOnce()
  expect(await read()).toMatchObject({ status: 'ok' })
  expect(await save(goesOnce)).toMatchObject({ type: 'finished' })
}, 120_000)

it('names the program that it cannot repair', async () => {
  const ffmpeg = join(bundled, 'ffmpeg', 'ffmpeg.exe')
  const aside = join(root, 'aside.exe')
  copyFileSync(ffmpeg, aside)
  rmSync(ffmpeg)
  try {
    const answer = await read()
    if (answer.status !== 'failed') throw new Error(JSON.stringify(answer))
    expect(answer.failure).toMatchObject({ kind: 'engine', program: 'ffmpeg' })
    expect(failureMessage(answer.failure)).toBe(
      'The program ffmpeg is missing or was changed. Your antivirus may have removed it. Install Grabmux again to repair it.',
    )
  } finally {
    copyFileSync(aside, ffmpeg)
  }
  // Once it is back, nothing has to be opened again.
  expect(await read()).toMatchObject({ status: 'ok' })
}, 120_000)
