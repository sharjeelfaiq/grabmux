import type { EngineStatus } from '@shared/api'
import { SelfTestError, type Programs, type UpdatableEngine } from './programs'
import type { Release } from './releases'
import { compareVersions } from './version'

export interface EngineUpdatesOptions {
  /** The engines that this system can replace, in the order in which they are shown. */
  engines: readonly UpdatableEngine[]
  programs: () => Promise<Programs>
  newest: (name: UpdatableEngine) => Promise<Release>
  install: (name: UpdatableEngine, release: Release) => Promise<void>
  previousVersions: () => Promise<Partial<Record<UpdatableEngine, string>>>
  usePrevious: (name: UpdatableEngine) => Promise<void>
}

/** Knows which engine versions are installed and which newer ones exist. */
export class EngineUpdates {
  private readonly newest = new Map<UpdatableEngine, Release>()
  private checkedAt: number | null = null
  private problem: string | null = null
  private checking: Promise<void> | undefined

  private installing: Promise<void> | undefined

  constructor(private readonly options: EngineUpdatesOptions) {}

  async status(): Promise<EngineStatus> {
    const programs = await this.options.programs()
    const previous = await this.options.previousVersions()
    const installed = { 'yt-dlp': programs.ytDlp.version, deno: programs.js.version }
    return {
      engines: this.options.engines.map((name) => {
        const newest = this.newest.get(name)?.version
        const isNewer = newest !== undefined && compareVersions(newest, installed[name]) > 0
        return {
          name,
          installed: installed[name],
          update: isNewer ? newest : null,
          previous: previous[name] ?? null,
        }
      }),
      isChecking: this.checking !== undefined,
      checkedAt: this.checkedAt,
      problem: this.problem,
    }
  }

  /** Being offline is normal, so this never throws. The reason is kept for Settings. */
  async check(): Promise<EngineStatus> {
    this.checking ??= this.askGitHub().finally(() => (this.checking = undefined))
    await this.checking
    return this.status()
  }

  /** Looks for a newer engine after YouTube may have changed. Never throws. */
  async lookForFix(): Promise<'available' | 'none' | 'unknown'> {
    try {
      const { engines, problem } = await this.check()
      if (engines.some(({ update }) => update !== null)) return 'available'
      return problem ? 'unknown' : 'none'
    } catch {
      return 'unknown'
    }
  }

  /** Installs every newer version that was found. The old ones stay until then. */
  async install(): Promise<EngineStatus> {
    this.installing ??= this.installNewer().finally(() => (this.installing = undefined))
    await this.installing
    return this.status()
  }

  async usePrevious(name: UpdatableEngine): Promise<EngineStatus> {
    await this.installing
    this.problem = null
    try {
      await this.options.usePrevious(name)
    } catch {
      this.problem = `The earlier ${name} version is missing or damaged, so nothing was changed.`
    }
    return this.status()
  }

  private async installNewer(): Promise<void> {
    this.problem = null
    for (const { name, installed, update } of (await this.status()).engines) {
      const release = this.newest.get(name)
      if (!update || !release) continue
      try {
        await this.options.install(name, release)
      } catch (error) {
        const reason =
          error instanceof SelfTestError ? "did not pass Grabmux's test" : 'could not be installed'
        this.problem = `The ${name} update ${reason}. Grabmux keeps using version ${installed}.`
      }
    }
  }

  private async askGitHub(): Promise<void> {
    const answers = await Promise.allSettled(
      this.options.engines.map(async (name) => {
        this.newest.set(name, await this.options.newest(name))
      }),
    )
    const failed = answers.some(({ status }) => status === 'rejected')
    this.problem = failed
      ? 'Grabmux could not check for updates. You may be offline, or GitHub may be busy.'
      : null
    if (!failed) this.checkedAt = Date.now()
  }
}
