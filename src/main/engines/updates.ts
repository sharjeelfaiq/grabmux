import type { EngineStatus } from '@shared/api'
import { latestRelease, type Fetch, type Release } from './releases'
import { UPDATABLE_ENGINES, type Programs, type UpdatableEngine } from './store'
import { compareVersions } from './version'

/** Knows which engine versions are installed and which newer ones exist. */
export class EngineUpdates {
  private readonly newest = new Map<UpdatableEngine, Release>()
  private checkedAt: number | null = null
  private problem: string | null = null
  private checking: Promise<void> | undefined

  constructor(
    private readonly programs: () => Promise<Programs>,
    private readonly fetch: Fetch,
  ) {}

  async status(): Promise<EngineStatus> {
    const programs = await this.programs()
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

  private async askGitHub(): Promise<void> {
    const answers = await Promise.allSettled(
      UPDATABLE_ENGINES.map(async (name) => {
        this.newest.set(name, await latestRelease(name, this.fetch))
      }),
    )
    const failed = answers.some(({ status }) => status === 'rejected')
    this.problem = failed
      ? 'Grabmux could not check for updates. You may be offline, or GitHub may be busy.'
      : null
    if (!failed) this.checkedAt = Date.now()
  }
}
