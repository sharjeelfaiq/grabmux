import type { EngineChannel, EngineStatus } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { SelfTestError, WrongFileError, type Programs, type UpdatableEngine } from './programs'
import type { Release } from './releases'
import { compareVersions, isPreview } from './version'

interface EngineUpdatesOptions {
  /** The engines that this system can replace, in the order in which they are shown. */
  engines: readonly UpdatableEngine[]
  programs: () => Promise<Programs>
  newest: (name: UpdatableEngine, channel: EngineChannel) => Promise<Release>
  install: (name: UpdatableEngine, release: Release) => Promise<void>
  previousVersions: () => Promise<Partial<Record<UpdatableEngine, string>>>
  usePrevious: (name: UpdatableEngine) => Promise<void>
  /** Goes from a preview of yt-dlp back to the stable version that was used before. */
  useStable: () => Promise<void>
}

/** What GitHub said when it was asked last. */
interface Found {
  newest: Map<UpdatableEngine, Release>
  checkedAt: number | null
}

/** A version that is newer than the one in use. */
export interface Newer {
  name: UpdatableEngine
  installed: string
  release: Release
}

/** A refused one has come, but it is damaged or did not pass the test. */
type Result = 'installed' | 'refused' | 'failed'

/** Without what only Renewal knows. */
type Versions = Omit<EngineStatus, 'renewed' | 'isOffered'>

/** Knows which engine versions are installed and which newer ones exist. */
export class EngineUpdates {
  private readonly found: Record<EngineChannel, Found> = {
    stable: { newest: new Map(), checkedAt: null },
    preview: { newest: new Map(), checkedAt: null },
  }
  private problem: string | null = null
  private checking: Promise<void> | undefined
  /** The stable version for which a preview was offered. */
  private offeredFor: string | undefined

  private installing: Promise<void> | undefined

  constructor(private readonly options: EngineUpdatesOptions) {}

  async status(): Promise<Versions> {
    const programs = await this.options.programs()
    const previous = await this.options.previousVersions()
    const installed = { 'yt-dlp': programs.ytDlp.version, deno: programs.js.version }
    const channel = isPreview(programs.ytDlp.version) ? 'preview' : 'stable'
    const found = this.found[channel]
    return {
      engines: this.options.engines.map((name) => {
        const newest = found.newest.get(name)?.version
        const isNewer = newest !== undefined && compareVersions(newest, installed[name]) > 0
        return {
          name,
          installed: installed[name],
          update: isNewer ? newest : null,
          previous: previous[name] ?? null,
        }
      }),
      channel,
      isChecking: this.checking !== undefined,
      checkedAt: found.checkedAt,
      bytes:
        found.checkedAt && [...found.newest.values()].reduce((sum, { bytes }) => sum + bytes, 0),
      problem: this.problem,
    }
  }

  /** What the last check has found. */
  async newer(): Promise<Newer[]> {
    const { engines, channel } = await this.status()
    return engines.flatMap(({ name, installed, update }) => {
      const release = this.found[channel].newest.get(name)
      return update && release ? [{ name, installed, release }] : []
    })
  }

  /** Being offline is normal, so this never throws. The reason is kept for Settings. */
  async check(): Promise<Versions> {
    this.checking ??= this.checkInUse().finally(() => (this.checking = undefined))
    await this.checking
    return this.status()
  }

  /** Looks for a newer engine after YouTube may have changed. Never throws. */
  async lookForFix(canOfferPreview = false): Promise<NonNullable<Failure['engineUpdate']>> {
    try {
      const { engines, channel, problem } = await this.check()
      if (engines.some(({ update }) => update !== null)) return 'available'
      if (problem) return 'unknown'
      if (channel === 'preview' || !canOfferPreview) return 'none'
      return await this.offerPreview()
    } catch {
      return 'unknown'
    }
  }

  /** Installs every newer version that was found. The old ones stay until then. */
  async install(): Promise<Versions> {
    this.installing ??= this.installNewer().finally(() => (this.installing = undefined))
    await this.installing
    return this.status()
  }

  /** Installs these, unless they are there by now. Answers with how each one went. */
  async take(wanted: readonly Newer[]): Promise<(Newer & { result: Result })[]> {
    while (this.installing) await this.installing
    const taken: (Newer & { result: Result })[] = []
    const isWanted = ({ name, release }: Newer) =>
      wanted.some((one) => one.name === name && one.release.version === release.version)
    this.installing = this.installNewer(isWanted, (one, result) =>
      taken.push({ ...one, result }),
    ).finally(() => (this.installing = undefined))
    await this.installing
    return taken
  }

  /** Changes to the version before, and with a second call back again. Answers whether it did. */
  async swap(name: UpdatableEngine): Promise<boolean> {
    while (this.installing) await this.installing
    return this.options.usePrevious(name).then(
      () => true,
      () => false,
    )
  }

  async usePrevious(name: UpdatableEngine): Promise<Versions> {
    this.problem = null
    if (!(await this.swap(name))) {
      this.problem = `The earlier ${name} version is missing or damaged, so nothing was changed.`
    }
    return this.status()
  }

  /** Installs the newest preview, or goes back to the stable version. */
  async useChannel(channel: EngineChannel): Promise<Versions> {
    while (this.installing) await this.installing
    this.installing = this.change(channel).finally(() => (this.installing = undefined))
    await this.installing
    return this.status()
  }

  private async change(wanted: EngineChannel): Promise<void> {
    this.problem = null
    const installed = (await this.options.programs()).ytDlp.version
    if (isPreview(installed) === (wanted === 'preview')) return
    if (wanted === 'stable') {
      try {
        await this.options.useStable()
      } catch {
        this.problem = 'The stable version could not be used, so nothing was changed.'
      }
      return
    }
    await this.askGitHub('preview')
    const release = this.found.preview.newest.get('yt-dlp')
    // The problem was noted while asking.
    if (this.problem || !release) return
    if (compareVersions(release.version, installed) > 0) {
      await this.replace('yt-dlp', release, installed)
    } else {
      this.problem = `There is no preview that is newer than version ${installed}, so nothing was changed.`
    }
  }

  private async installNewer(
    isWanted: (one: Newer) => boolean = () => true,
    onResult?: (one: Newer, result: Result) => void,
  ): Promise<void> {
    this.problem = null
    for (const one of (await this.newer()).filter(isWanted)) {
      const result = await this.replace(one.name, one.release, one.installed)
      onResult?.(one, result)
      // Whoever asked for these says it in other words.
      if (onResult && result === 'refused') this.problem = null
    }
  }

  private async replace(
    name: UpdatableEngine,
    release: Release,
    installed: string,
  ): Promise<Result> {
    try {
      await this.options.install(name, release)
      return 'installed'
    } catch (error) {
      const kind = isPreview(release.version) ? 'preview' : 'update'
      this.problem = `The ${name} ${kind} ${reasonFor(error)}. Grabmux keeps using version ${installed}.`
      return error instanceof SelfTestError || error instanceof WrongFileError
        ? 'refused'
        : 'failed'
    }
  }

  /** The newest stable version did not help. Each stable version leads to one offer. */
  private async offerPreview(): Promise<'none' | 'preview' | 'preview-known'> {
    const installed = (await this.options.programs()).ytDlp.version
    const preview = await this.options.newest('yt-dlp', 'preview').catch(() => undefined)
    if (!preview || compareVersions(preview.version, installed) <= 0) return 'none'
    if (this.offeredFor === installed) return 'preview-known'
    this.offeredFor = installed
    return 'preview'
  }

  private async checkInUse(): Promise<void> {
    const { ytDlp } = await this.options.programs()
    await this.askGitHub(isPreview(ytDlp.version) ? 'preview' : 'stable')
  }

  private async askGitHub(channel: EngineChannel): Promise<void> {
    const found = this.found[channel]
    const answers = await Promise.allSettled(
      this.options.engines.map(async (name) => {
        found.newest.set(name, await this.options.newest(name, channel))
      }),
    )
    const failed = answers.some(({ status }) => status === 'rejected')
    this.problem = failed
      ? 'Grabmux could not check for updates. You may be offline, or GitHub may be busy.'
      : null
    if (!failed) found.checkedAt = Date.now()
  }
}

function reasonFor(error: unknown): string {
  if (!(error instanceof SelfTestError)) return 'could not be installed'
  // yt-dlp says this itself. On Android, Python is a part of the app.
  return error.message.includes('unsupported version of Python')
    ? 'needs a newer Python, which only a new version of Grabmux can bring'
    : "did not pass Grabmux's test"
}
