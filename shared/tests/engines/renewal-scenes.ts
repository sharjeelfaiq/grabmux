import assert from 'node:assert/strict'
import type { SettingsStore } from '@shared/backend/database/settings'
import {
  SelfTestError,
  WrongFileError,
  type Programs,
  type UpdatableEngine,
} from '@shared/backend/engines/programs'
import { Renewal } from '@shared/backend/engines/renewal'
import { EngineUpdates } from '@shared/backend/engines/updates'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const OLD = { 'yt-dlp': '2026.12.12', deno: '2.9.9' }
const NEW = '2026.12.27'
const PREVIEW = '2026.12.27.232701'

/** A device with its programs, and GitHub with the newest versions. Nothing is real but the code. */
export class RenewalWorld {
  now = Date.parse('2026-12-28T12:00:00Z')
  isOnline = true
  isFree = true
  running = 0
  /** What goes wrong with an installation. */
  fault: Error | undefined
  /** How often GitHub was asked. */
  asked = 0
  readonly installs: string[] = []
  readonly installed = { ...OLD }
  readonly previous: Partial<Record<UpdatableEngine, string>> = {}
  readonly newest = { 'yt-dlp': NEW, deno: OLD.deno, preview: PREVIEW }
  publishedAt: number | undefined = this.now - 2 * DAY
  renewal!: Renewal
  updates!: EngineUpdates

  constructor(
    readonly engines: readonly UpdatableEngine[],
    readonly settings: SettingsStore,
  ) {
    this.open()
  }

  /** Grabmux starts, also once more. */
  open(): void {
    this.renewal?.close()
    this.updates = new EngineUpdates({
      engines: this.engines,
      programs: () => Promise.resolve(this.programs),
      newest: (name, channel) => {
        this.asked++
        if (!this.isOnline) return Promise.reject(new TypeError('fetch failed'))
        const version = this.newest[channel === 'preview' && name === 'yt-dlp' ? 'preview' : name]
        const { publishedAt } = this
        const file = { url: 'https://github.com/', bytes: 20 * 1024 ** 2, sha256: 'a' }
        return Promise.resolve({ version, ...file, ...(publishedAt && { publishedAt }) })
      },
      install: (name, { version }) => {
        this.installs.push(`${name} ${version}`)
        if (this.fault) return Promise.reject(this.fault)
        this.use(name, version)
        return Promise.resolve()
      },
      previousVersions: () => Promise.resolve({ ...this.previous }),
      usePrevious: (name) => {
        const version = this.previous[name]
        if (!version) return Promise.reject(new Error('There is no earlier one'))
        this.use(name, version)
        return Promise.resolve()
      },
      useStable: () => Promise.reject(new Error('Not used here')),
    })
    this.renewal = new Renewal(this, () => this.now)
    this.renewal.watch({ running: () => this.running, mayDownload: () => this.isFree })
  }

  get programs(): Programs {
    const program = (version: string) => ({ path: 'x', version })
    const { 'yt-dlp': ytDlp, deno } = this.installed
    const others = { ffmpeg: program('1'), ffprobe: program('1') }
    return { ytDlp: program(ytDlp), js: program(deno), ...others }
  }

  get status() {
    return this.renewal.tell(this.updates.status())
  }

  async later(ms: number): Promise<void> {
    this.now += ms
    await this.renewal.look()
  }

  switchOn(): void {
    this.settings.set({ renewsItself: true })
  }

  private use(name: UpdatableEngine, version: string): void {
    this.previous[name] = this.installed[name]
    this.installed[name] = version
  }
}

const EXTRACTION = 'ERROR: Unable to extract video data; please report this issue'
const BOT_CHECK = 'ERROR: Sign in to confirm you’re not a bot'

/** YouTube worked with the version before, and Grabmux has renewed it since. */
async function renewed(world: RenewalWorld): Promise<void> {
  world.switchOn()
  world.renewal.noteWorked('youtube', world.programs)
  await world.renewal.look(true)
  assert.equal(world.installed['yt-dlp'], NEW)
  world.running = 1
}

/** Everything that has to be true in both apps. */
export const RENEWAL_SCENES: { name: string; play: (world: RenewalWorld) => Promise<void> }[] = [
  {
    name: 'asks GitHub at the start and changes nothing while the switch is off',
    play: async (world) => {
      await world.renewal.look(true)
      await world.later(3 * DAY)
      assert.equal(world.asked, world.engines.length)
      assert.deepEqual(world.installs, [])
      assert.equal(await world.renewal.instead('youtube', EXTRACTION), undefined)
    },
  },
  {
    name: 'offers it once, and not again after a no',
    play: async (world) => {
      assert.equal((await world.status).isOffered, false)
      await world.renewal.look(true)
      assert.equal((await world.status).isOffered, true)
      world.settings.set({ renewalOffered: true })
      assert.equal((await world.status).isOffered, false)
      world.open()
      await world.renewal.look(true)
      assert.equal((await world.status).isOffered, false)
    },
  },
  {
    name: 'renews with the switch on, and says so in Settings',
    play: async (world) => {
      world.switchOn()
      await world.renewal.look(true)
      assert.deepEqual(world.installs, [`yt-dlp ${NEW}`])
      const { renewed, problem, bytes } = await world.status
      assert.deepEqual(renewed, [{ name: 'yt-dlp', version: NEW, at: world.now, isBad: false }])
      assert.equal(problem, null)
      assert.equal(bytes, world.engines.length * 20 * 1024 ** 2)
    },
  },
  {
    name: 'renews at once when the switch is turned on',
    play: async (world) => {
      await world.renewal.look(true)
      world.switchOn()
      await world.renewal.look()
      assert.equal(world.installs.length, 1)
    },
  },
  {
    name: 'looks once a day while it is open',
    play: async (world) => {
      world.newest['yt-dlp'] = OLD['yt-dlp']
      world.switchOn()
      await world.renewal.look(true)
      const { asked } = world
      await world.later(23 * HOUR)
      assert.equal(world.asked, asked)
      world.newest['yt-dlp'] = NEW
      await world.later(HOUR)
      assert.equal(world.asked, 2 * asked)
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'catches up after three days without a start',
    play: async (world) => {
      world.newest['yt-dlp'] = OLD['yt-dlp']
      world.switchOn()
      await world.renewal.look(true)
      world.newest['yt-dlp'] = NEW
      world.now += 3 * DAY
      world.open()
      await world.renewal.look(true)
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'waits a day with a new version, but not when a site cannot be read',
    play: async (world) => {
      world.publishedAt = world.now - HOUR
      world.switchOn()
      await world.renewal.look(true)
      assert.deepEqual(world.installs, [])
      world.running = 1
      assert.ok(await world.renewal.instead('youtube', EXTRACTION))
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'takes a version when its first day is over',
    play: async (world) => {
      world.publishedAt = world.now - 20 * HOUR
      world.switchOn()
      await world.renewal.look(true)
      await world.later(3 * HOUR)
      assert.deepEqual(world.installs, [])
      await world.later(HOUR)
      assert.equal(world.installs.length, 1)
    },
  },
  {
    name: 'waits with a version whose age nobody knows',
    play: async (world) => {
      world.publishedAt = undefined
      world.switchOn()
      await world.renewal.look(true)
      assert.deepEqual(world.installs, [])
    },
  },
  {
    name: 'stays with previews, and does not wait a day for them',
    play: async (world) => {
      world.installed['yt-dlp'] = '2026.12.26.232701'
      world.publishedAt = world.now - HOUR
      world.switchOn()
      await world.renewal.look(true)
      assert.equal(world.installed['yt-dlp'], PREVIEW)
      assert.equal((await world.status).channel, 'preview')
    },
  },
  {
    name: 'waits until nothing is read or saved any more',
    play: async (world) => {
      world.running = 1
      world.switchOn()
      await world.renewal.look(true)
      await world.later(HOUR)
      assert.deepEqual(world.installs, [])
      world.running = 0
      await world.later(60_000)
      assert.equal(world.installs.length, 1)
    },
  },
  {
    name: 'waits for a connection that costs no data',
    play: async (world) => {
      world.isFree = false
      world.switchOn()
      await world.renewal.look(true)
      const { asked } = world
      world.running = 1
      assert.equal(await world.renewal.instead('youtube', EXTRACTION), undefined)
      world.running = 0
      await world.later(2 * DAY)
      assert.equal(world.asked, asked)
      assert.deepEqual(world.installs, [])
      world.isFree = true
      await world.later(60_000)
      assert.equal(world.installs.length, 1)
    },
  },
  {
    name: 'tries again after an hour without internet',
    play: async (world) => {
      world.isOnline = false
      world.switchOn()
      await world.renewal.look(true)
      assert.match((await world.status).problem ?? '', /could not check/)
      world.isOnline = true
      const { asked } = world
      await world.later(HOUR / 2)
      assert.equal(world.asked, asked)
      await world.later(HOUR / 2)
      assert.equal(world.installs.length, 1)
    },
  },
  ...(
    [
      ['did not pass the test', new SelfTestError('no')],
      ['does not match its checksum', new WrongFileError('no')],
    ] as const
  ).map(([what, fault]) => ({
    name: `keeps the old version if the new one ${what}, and never tries that one again`,
    play: async (world: RenewalWorld) => {
      world.fault = fault
      world.switchOn()
      await world.renewal.look(true)
      assert.equal(world.installed['yt-dlp'], OLD['yt-dlp'])
      const { renewed, problem } = await world.status
      assert.deepEqual(renewed, [{ name: 'yt-dlp', version: NEW, at: world.now, isBad: true }])
      assert.equal(problem, null)

      world.fault = undefined
      world.open()
      await world.renewal.look(true)
      await world.later(2 * DAY)
      assert.equal(world.installs.length, 1)
      world.newest['yt-dlp'] = '2026.12.29'
      await world.later(DAY)
      assert.equal(world.installed['yt-dlp'], '2026.12.29')
    },
  })),
  {
    name: 'tries again a day after a full drive',
    play: async (world) => {
      world.fault = new Error('ENOSPC: no space left on device')
      world.switchOn()
      await world.renewal.look(true)
      const { renewed, problem } = await world.status
      assert.deepEqual(renewed, [])
      assert.match(problem ?? '', /could not be installed/)
      world.fault = undefined
      await world.later(HOUR)
      assert.equal(world.installs.length, 1)
      await world.later(DAY)
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'begins again when Grabmux ended in the middle',
    play: async (world) => {
      world.switchOn()
      // It never came to an answer, so nothing was remembered.
      world.fault = new Error('ended')
      await world.renewal.look(true)
      world.fault = undefined
      world.open()
      await world.renewal.look(true)
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'does not bring back what the user has left by hand',
    play: async (world) => {
      world.switchOn()
      await world.renewal.look(true)
      const { engines, renewed } = await world.renewal.usePrevious('yt-dlp')
      assert.equal(engines[0]?.installed, OLD['yt-dlp'])
      assert.deepEqual(renewed, [])
      await world.later(2 * DAY)
      assert.equal(world.installed['yt-dlp'], OLD['yt-dlp'])
      // They can change their mind, by hand again.
      await world.renewal.usePrevious('yt-dlp')
      assert.equal(world.installed['yt-dlp'], NEW)
      assert.deepEqual(world.settings.renewal.refused, [`yt-dlp ${OLD['yt-dlp']}`])
    },
  },
  {
    name: 'goes back once if a site worked before and the old version still reads it',
    play: async (world) => {
      await renewed(world)
      const another = await world.renewal.instead('youtube', EXTRACTION)
      assert.equal(world.installed['yt-dlp'], OLD['yt-dlp'])
      await another?.ended(true)
      const [line] = (await world.status).renewed
      assert.deepEqual(line, { name: 'yt-dlp', version: NEW, at: world.now, isBad: true })
      world.running = 0
      await world.later(2 * DAY)
      assert.equal(world.installed['yt-dlp'], OLD['yt-dlp'])
    },
  },
  {
    name: 'keeps the new version if the old one fails too, and asks it only three times',
    play: async (world) => {
      await renewed(world)
      for (let i = 0; i < 3; i++) {
        const another = await world.renewal.instead('youtube', EXTRACTION)
        assert.ok(another)
        await another.ended(false)
        assert.equal(world.installed['yt-dlp'], NEW)
      }
      assert.equal(await world.renewal.instead('youtube', EXTRACTION), undefined)
    },
  },
  {
    name: 'does not go back for a site that works with the new version, or never worked',
    play: async (world) => {
      await renewed(world)
      assert.equal(await world.renewal.instead('vimeo', EXTRACTION), undefined)
      world.renewal.noteWorked('youtube', world.programs)
      assert.equal(await world.renewal.instead('youtube', EXTRACTION), undefined)
      assert.equal(world.installed['yt-dlp'], NEW)
    },
  },
  {
    name: 'does nothing after a bot check, or while something else is running',
    play: async (world) => {
      world.switchOn()
      world.running = 1
      assert.equal(await world.renewal.instead('youtube', BOT_CHECK), undefined)
      world.running = 2
      assert.equal(await world.renewal.instead('youtube', EXTRACTION), undefined)
      assert.equal(world.asked, 0)
    },
  },
]
