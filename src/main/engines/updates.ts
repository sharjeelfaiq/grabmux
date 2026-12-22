import type { EngineStatus } from '@shared/api'
import { latestRelease, type Fetch, type Release } from './releases'
import { UPDATABLE_ENGINES, type Programs, type UpdatableEngine } from './store'
import { compareVersions } from './version'

export interface EngineUpdatesOptions {
  programs: () => Promise<Programs>
  fetch: Fetch
  install: (name: UpdatableEngine, release: Release) => Promise<void>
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
    const installed = { 'yt-dlp': programs.ytDlp.version, deno: programs.deno.version }
    return {
      engines: UPDATABLE_ENGINES.map((name) => {
        const newest = this.newest.get(name)?.version
        const isNewer = newest !== undefined && compareVersions(newest, installed[name]) > 0
        return { name, installed: installed[name], update: isNewer ? newest : null }
      }),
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

  /** Installs every newer version that was found. The old ones stay until then. */
  async install(): Promise<EngineStatus> {
    this.installing ??= this.installNewer().finally(() => (this.installing = undefined))
    await this.installing
    return this.status()
  }

  private async installNewer(): Promise<void> {
    this.problem = null
    for (const { name, update } of (await this.status()).engines) {
      const release = this.newest.get(name)
      if (!update || !release) continue
      try {
        await this.options.install(name, release)
      } catch {
        this.problem = `The ${name} update could not be installed. Grabmux keeps using the version it has.`
      }
    }
  }

  private async askGitHub(): Promise<void> {
    const answers = await Promise.allSettled(
      UPDATABLE_ENGINES.map(async (name) => {
        this.newest.set(name, await latestRelease(name, this.options.fetch))
      }),
    )
    const failed = answers.some(({ status }) => status === 'rejected')
    this.problem = failed
      ? 'Grabmux could not check for updates. You may be offline, or GitHub may be busy.'
      : null
    if (!failed) this.checkedAt = Date.now()
  }
}
