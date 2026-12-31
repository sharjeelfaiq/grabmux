import type { EngineStatus } from '@shared/api'
import type { SettingsStore } from '@shared/backend/database/settings'
import { isKnown, type Site } from '@shared/facts/sites/sites'
import { classifyFailure } from './classify-failure'
import type { Programs, UpdatableEngine } from './programs'
import type { RenewalState } from './renewal-state'
import type { EngineUpdates, Newer } from './updates'
import { isPreview } from './version'

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
/** A timer for a whole day would stand still while the device sleeps. */
const TICK_MS = 60_000
/** A video can fail for many reasons, so the version before is not asked each time. */
const MOST_TRIES = 3
const MOST_REFUSED = 10

export interface Surroundings {
  /** How many videos and lists are being read or saved. */
  running: () => number
  /** Whether the connection is one that the user wants to use. */
  mayDownload: () => boolean | Promise<boolean>
  /** What failed before is tried once more. Then only the version in use is asked. */
  isTryingAgain?: () => boolean
  /** Called after each look, when another version may be there. */
  looked?: () => void
}

/** Another version is in use now, so what failed is worth one more try. */
interface AnotherTry {
  /** Has to hear how that went. */
  ended: (isGood: boolean) => Promise<void>
}

const nameOf = (name: UpdatableEngine, version: string): string => `${name} ${version}`

/**
 * Renews yt-dlp, and on Windows Deno, without asking (GM-342). It does so only while the user wants
 * this. EngineUpdates does the work, and this decides when.
 */
export class Renewal {
  private timer: ReturnType<typeof setInterval> | undefined
  private looking: Promise<void> | undefined
  private nextLook = 0
  private nextInstall = 0
  private around: Surroundings = { running: () => 0, mayDownload: () => true }

  constructor(
    private readonly options: {
      updates: EngineUpdates
      settings: Pick<SettingsStore, 'get' | 'renewal'>
    },
    /** Replaced in tests. */
    private readonly now: () => number = () => Date.now(),
  ) {}

  /** The backend says what is going on. */
  watch(around: Surroundings): void {
    this.around = around
  }

  /** Asks GitHub once, whatever the user has chosen, and then goes on once a day. */
  start(): void {
    this.close()
    void this.look(true)
    this.timer = setInterval(() => void this.look(), TICK_MS)
  }

  close(): void {
    clearInterval(this.timer)
  }

  /** Looks if a day has passed, and renews if nothing is in the way. Never throws. */
  look(isStart = false): Promise<void> {
    this.looking ??= this.lookNow(isStart)
      .catch(() => undefined)
      .finally(() => {
        this.looking = undefined
        this.around.looked?.()
      })
    return this.looking
  }

  /** What Settings shows, with what happened without the user. */
  async tell(asked: ReturnType<EngineUpdates['status']>): Promise<EngineStatus> {
    const status = await asked
    const installed = (name: UpdatableEngine) =>
      status.engines.find((engine) => engine.name === name)?.installed
    const { renewalOffered } = this.options.settings.get()
    return {
      ...status,
      renewed: this.state.last
        .filter(({ name, version, from, isBad }) => installed(name) === (isBad ? from : version))
        .map(({ name, version, at, isBad }) => ({ name, version, at, isBad })),
      isOffered: !this.isOn && !renewalOffered && (await this.wanted()).length > 0,
    }
  }

  /** The user looks. With their yes, what is found is installed at once if nothing is in the way. */
  async check(): Promise<EngineStatus> {
    await this.options.updates.check()
    if (this.isOn) await this.look()
    return this.tell(this.options.updates.status())
  }

  /** The user goes back by hand. What they leave is not installed again without them. */
  async usePrevious(name: UpdatableEngine): Promise<EngineStatus> {
    const { updates } = this.options
    const before = await this.versionOf(name)
    const status = await updates.usePrevious(name)
    const chosen = await this.versionOf(name)
    if (before && chosen && before !== chosen) {
      this.refuse(name, before)
      const { refused } = this.state
      const wanted = nameOf(name, chosen)
      this.change({ refused: refused.filter((one) => one !== wanted) })
    }
    return this.tell(Promise.resolve(status))
  }

  /** These versions have read a video of this site. */
  noteWorked(site: Site, { ytDlp, js }: Programs): void {
    const versions = `${ytDlp.version} ${js.version}`
    const { worked } = this.state
    if (isKnown(site) && worked[site] !== versions) {
      this.change({ worked: { ...worked, [site]: versions } })
    }
  }

  /**
   * A video has failed. A newer version may repair that, or the version before if a renewal is the
   * reason. A bot check never leads to either. Never throws.
   */
  async instead(site: Site, output: string): Promise<AnotherTry | undefined> {
    const kind = classifyFailure(output)
    // The one that has failed still counts.
    if (!this.isOn || this.around.running() > 1 || this.around.isTryingAgain?.()) return undefined
    try {
      if (kind === 'extraction' && (await this.renewNow())) {
        return { ended: () => Promise.resolve() }
      }
      if (/^(extraction|refused|unknown)$/.test(kind)) return await this.goBack(site)
    } catch {
      // Then the message about the first try is shown.
    }
    return undefined
  }

  private get isOn(): boolean {
    return this.options.settings.get().renewsItself
  }

  private get state(): RenewalState {
    return this.options.settings.renewal
  }

  private change(changes: Partial<RenewalState>): void {
    this.options.settings.renewal = { ...this.state, ...changes }
  }

  private async lookNow(isStart: boolean): Promise<void> {
    if (!this.isOn && !isStart) return
    if (isStart || this.isTime(this.nextLook)) {
      if (!isStart && !(await this.around.mayDownload())) return
      const { problem } = await this.options.updates.check()
      this.nextLook = this.now() + (problem ? HOUR : DAY)
    }
    if (!this.isOn || !this.isTime(this.nextInstall)) return
    const wanted = await this.wanted()
    if (wanted.length === 0 || !(await this.around.mayDownload())) return
    // Asked last, because a video may have begun meanwhile.
    if (this.around.running() === 0) await this.renew(wanted)
  }

  /** Also after the clock was set back. */
  private isTime(time: number): boolean {
    const now = this.now()
    return now >= time || time - now > DAY
  }

  /** Newer versions that may be installed without asking. */
  private async wanted(isUrgent = false): Promise<Newer[]> {
    const { refused } = this.state
    return (await this.options.updates.newer()).filter(
      ({ name, release: { version, publishedAt } }) =>
        !refused.includes(nameOf(name, version)) &&
        // Its makers may take back a faulty one soon. Previews come every day, so none would be old.
        (isUrgent ||
          isPreview(version) ||
          (publishedAt !== undefined && this.now() - publishedAt >= DAY)),
    )
  }

  private async renewNow(): Promise<boolean> {
    if (!(await this.around.mayDownload())) return false
    await this.options.updates.check()
    const wanted = await this.wanted(true)
    return wanted.length > 0 && (await this.renew(wanted))
  }

  /** Answers whether one of them is in use now. */
  private async renew(wanted: Newer[]): Promise<boolean> {
    const taken = await this.options.updates.take(wanted)
    for (const { name, installed: from, release, result } of taken) {
      const { version } = release
      if (result === 'failed') this.nextInstall = this.now() + DAY
      else this.note({ name, version, from, isBad: result === 'refused' })
    }
    return taken.some(({ result }) => result === 'installed')
  }

  /** Only if this site worked with the version before, and never with the one in use. */
  private async goBack(site: Site): Promise<AnotherTry | undefined> {
    const { last, worked } = this.state
    const { engines } = await this.options.updates.status()
    const onTrial = last.filter(
      ({ name, version, from, isBad, tries }) =>
        !isBad &&
        tries < MOST_TRIES &&
        engines.some(
          (one) => one.name === name && one.installed === version && one.previous === from,
        ),
    )
    const before = worked[site]
    if (onTrial.length === 0 || !before) return undefined
    const isOld = onTrial.some(({ from }) => before.split(' ').includes(from))
    if (!isOld) return undefined
    this.change({
      last: last.map((one) => (onTrial.includes(one) ? { ...one, tries: one.tries + 1 } : one)),
    })
    const swapped: typeof onTrial = []
    for (const one of onTrial) {
      if (await this.options.updates.swap(one.name)) swapped.push(one)
    }
    if (swapped.length === 0) return undefined
    return {
      ended: async (isGood) => {
        for (const { name, version, from } of swapped) {
          if (isGood) this.note({ name, version, from, isBad: true })
          else await this.options.updates.swap(name)
        }
      },
    }
  }

  private note(one: Omit<RenewalState['last'][number], 'at' | 'tries'>): void {
    const others = this.state.last.filter(({ name }) => name !== one.name)
    this.change({ last: [...others, { ...one, at: this.now(), tries: 0 }] })
    if (one.isBad) this.refuse(one.name, one.version)
  }

  private refuse(name: UpdatableEngine, version: string): void {
    const refused = new Set([...this.state.refused, nameOf(name, version)])
    this.change({ refused: [...refused].slice(-MOST_REFUSED) })
  }

  private async versionOf(name: UpdatableEngine): Promise<string | undefined> {
    const { engines } = await this.options.updates.status()
    return engines.find((engine) => engine.name === name)?.installed
  }
}
