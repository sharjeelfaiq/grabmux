import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { linkTo } from '@shared/facts/sites/video-link'
import { RenewalWorld } from '../../../shared/tests/engines/renewal-scenes'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { serveLocalVideo, type LocalVideo } from './local-video'

// The real yt-dlp. One of its two versions is told to do something that it cannot, as if a site had
// changed. When Grabmux renews is tested in unit/engines/renewal.test.ts.
const OLD = '2026.12.12'
const NEW = '2026.12.27'
/** A download has its own answer of the site, so it fails with these, before its first byte. */
const BREAKS = ['--exec', 'before_dl:echo ERROR: Unable to extract the player 1>&2 & exit 1 & rem']
let root: string
let local: LocalVideo
let broken: string
let world: RenewalWorld
let backend: Backend
let ends: DownloadEvent[]
/** The version that does not work, and from when on. */
let faulty: string | undefined

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-renewal-'))
  local = await serveLocalVideo(join(root, 'server'))
  broken = join(root, 'broken.json')
  // yt-dlp finds nothing to save in it.
  const nothing = { id: 'localvid_01', title: 'Nothing', extractor: 'youtube', formats: [] }
  writeFileSync(broken, JSON.stringify({ ...nothing, extractor_key: 'Youtube' }))
}, 120_000)
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

let round = 0
beforeEach(() => {
  const saveFolder = join(root, `saved-${++round}`)
  mkdirSync(saveFolder)
  ends = []
  faulty = undefined
  const settings = new SettingsStore(openDatabase(':memory:'), saveFolder)
  settings.set({ renewsItself: true })
  world = new RenewalWorld(['yt-dlp'], settings)
  backend = new Backend({
    ...testOptions,
    settings,
    updates: world.updates,
    renewal: world.renewal,
    logFolder: join(root, `logs-${round}`),
    programs: (): Promise<Programs> => {
      const version = world.installed['yt-dlp']
      const { ytDlp } = local.programs
      const leadingArgs =
        version === faulty ? ['--load-info-json', broken, ...BREAKS] : ytDlp.leadingArgs
      return Promise.resolve({ ...local.programs, ytDlp: { ...ytDlp, version, leadingArgs } })
    },
    send: (event) => {
      if (event.type !== 'progress') ends.push(event)
    },
  })
})
afterEach(() => backend.stopEverything())

const read = () => backend['video:details']({ text: linkTo('localvid_01') })
async function save() {
  const started = await backend['download:start']({
    videoId: 'localvid_01',
    quality: { kind: 'best' },
  })
  if (!started.ok) throw new Error(JSON.stringify(started))
  await expect.poll(() => ends.length, { timeout: 60_000 }).toBe(1)
  return ends[0]!
}

it('renews when a video cannot be read, and reads it once more', async () => {
  faulty = OLD
  expect(await read()).toMatchObject({ status: 'ok' })
  expect(world.installs).toEqual([`yt-dlp ${NEW}`])
}, 120_000)

it('goes back when only the new version cannot read a video', async () => {
  expect(await read()).toMatchObject({ status: 'ok' })
  await world.renewal.look(true)
  expect(world.installed['yt-dlp']).toBe(NEW)
  faulty = NEW
  expect(await read()).toMatchObject({ status: 'ok' })
  expect(world.installed['yt-dlp']).toBe(OLD)
  expect((await backend['engines:get']()).renewed).toMatchObject([{ version: NEW, isBad: true }])
}, 120_000)

it('goes on with a renewed version when a download fails', async () => {
  expect(await read()).toMatchObject({ status: 'ok' })
  faulty = OLD
  expect(world.installs).toEqual([])
  expect(await save()).toMatchObject({ type: 'finished' })
  expect(world.installs).toEqual([`yt-dlp ${NEW}`])
}, 120_000)

it('saves a video after an update that failed with the version before', async () => {
  world.settings.set({ renewsItself: false })
  expect(await read()).toMatchObject({ status: 'ok' })
  faulty = OLD
  expect(await save()).toMatchObject({ type: 'failed', failure: { kind: 'extraction' } })
  expect(await backend['failed:count-again']()).toBe(0)
  await backend['engines:install']()
  expect(await backend['failed:count-again']()).toBe(1)
  await backend['failed:try-again']({ isWanted: true })
  await expect.poll(() => ends.length, { timeout: 60_000 }).toBe(2)
  expect(ends[1]).toMatchObject({ type: 'finished' })
  expect(await backend['failed:get']()).toEqual([])
}, 120_000)

it('leaves the version alone while the switch is off', async () => {
  world.settings.set({ renewsItself: false })
  faulty = OLD
  expect(await read()).toMatchObject({ status: 'failed', failure: { engineUpdate: 'available' } })
  expect(world.installs).toEqual([])
}, 120_000)
