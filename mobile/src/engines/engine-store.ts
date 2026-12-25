import { keepPlayers } from '@shared/backend/engines/keep-player'
import type { Programs } from '@shared/backend/engines/programs'
import type { Release, Source } from '@shared/backend/engines/releases'
import { compareVersions, isPreview } from '@shared/backend/engines/version'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import engines from '../../engines.json'
import engine, { type EnginePaths } from '../../modules/grabmux-engine'
import { MEASURE_STEPS } from './measure-steps'
import { START_SCRIPT } from './start-script'

/** Updates come from nowhere else. This file runs with any Python, so it is not made for Android. */
export const YT_DLP: Source = { repo: 'yt-dlp/yt-dlp', asset: 'yt-dlp' }

/** Stored as active.json. */
interface Choice {
  active?: string
  /** The version that was in use before, so the user can go back to it. */
  previous?: string
  /** The stable version to go back to while a preview is in use. */
  stable?: string
}

const BUNDLED = engines['yt-dlp'].version
const FILE = 'yt-dlp'
const RECORD = 'sha256.txt'
/** Where the start script unpacks each version. */
const UNPACKED = 'unpacked'
const SCRIPT = 'start.py'
const PLUGINS = 'plugins'
const REMOVE = { recursive: true, force: true }

const isVersion = (value: unknown): value is string =>
  typeof value === 'string' && /^\d+(\.\d+)*$/.test(value)

/**
 * Knows where every program is, and keeps newer versions of yt-dlp beside the one that came with
 * the app. Android runs the other programs only from the app itself.
 */
export class EngineStore {
  private isCleanedUp = false

  constructor(
    private readonly folder = join(engine.folders().files, 'yt-dlp'),
    /** Another one only in tests, so that the newest version counts as newer. */
    private readonly bundled = BUNDLED,
  ) {}

  /** Unpacks or repairs what is needed, then returns every program. */
  async prepare(): Promise<Programs> {
    let paths = await engine.prepare(false)
    if ((await engine.sha256(paths.ytDlp).catch(() => '')) !== engines['yt-dlp'].sha256) {
      paths = await engine.prepare(true)
      await rm(join(this.folder, UNPACKED), REMOVE)
      if ((await engine.sha256(paths.ytDlp)) !== engines['yt-dlp'].sha256) {
        throw new Error('The copy of yt-dlp that came with Grabmux is damaged. Reinstall Grabmux.')
      }
    }
    await mkdir(this.folder, { recursive: true })
    await writeFile(join(this.folder, SCRIPT), START_SCRIPT)
    const { active, previous, stable } = await this.readChoice()
    // Only at the start, when no download can be using an old version.
    if (!this.isCleanedUp) {
      this.isCleanedUp = true
      await this.removeUnused(
        [active, previous, stable].flatMap((version) => version ?? []),
        this.bundled,
      )
    }
    // A newer copy that arrived with an app update replaces an older one.
    if (active && compareVersions(active, this.bundled) > 0 && (await this.isIntact(active))) {
      return this.programs(paths, join(this.folder, active, FILE), active)
    }
    return this.programs(paths, paths.ytDlp, this.bundled)
  }

  /** Uses a new version from the next download on, but only if it passes the test. */
  async install(release: Release, test: (programs: Programs) => Promise<void>): Promise<void> {
    const programs = await this.prepare()
    const folder = join(this.folder, release.version)
    const partial = `${folder}.partial`
    try {
      await rm(partial, REMOVE)
      await mkdir(partial, { recursive: true })
      const file = join(partial, FILE)
      const sum = await engine.download(release.url, file, release.bytes)
      if (sum !== release.sha256) {
        throw new Error('The update does not match its published checksum')
      }
      await writeFile(join(partial, RECORD), sum)
      await rm(folder, REMOVE)
      await rm(join(this.folder, UNPACKED, release.version), REMOVE)
      await rename(partial, folder)
      const paths = await engine.prepare(false)
      await test(await this.programs(paths, join(folder, FILE), release.version))
    } catch (error) {
      await rm(partial, REMOVE).catch(() => undefined)
      await rm(folder, REMOVE).catch(() => undefined)
      throw error
    }
    await this.use(release.version, programs.ytDlp.version)
  }

  /** The version that the user can go back to. */
  async previousVersion(): Promise<string | undefined> {
    const { active, previous } = await this.readChoice()
    if (!previous || previous === active) return undefined
    return compareVersions(previous, this.bundled) >= 0 ? previous : undefined
  }

  async usePrevious(): Promise<void> {
    const { active } = await this.readChoice()
    const previous = await this.previousVersion()
    if (!previous || (previous !== this.bundled && !(await this.isIntact(previous)))) {
      throw new Error('There is no earlier yt-dlp to go back to')
    }
    await this.use(previous, active)
  }

  /** Goes from a preview back to the stable version before it, without downloading. */
  async useStable(): Promise<void> {
    const { active, stable } = await this.readChoice()
    const isUsable =
      stable && compareVersions(stable, this.bundled) > 0 && (await this.isIntact(stable))
    // The one that came with the app is always there.
    await this.use(isUsable ? stable : this.bundled, active)
  }

  private async use(version: string, before: string | undefined): Promise<void> {
    const { stable } = await this.readChoice()
    const isStable = before !== undefined && !isPreview(before)
    await this.writeChoice({
      active: version,
      previous: before,
      stable: isStable ? before : stable,
    })
  }

  private async programs(
    { python, qjs, ffmpeg, ffprobe }: EnginePaths,
    file: string,
    version: string,
  ): Promise<Programs> {
    const keep = await keepPlayers({
      // Another version may prepare YouTube's player in another way.
      cache: join(engine.folders().cache, `yt-dlp-cache-${version}`),
      plugins: join(this.folder, PLUGINS),
    })
    const measuring = join(this.folder, PLUGINS, 'measure', 'yt_dlp_plugins', 'extractor')
    await mkdir(measuring, { recursive: true })
    await writeFile(join(measuring, 'measure_steps.py'), MEASURE_STEPS)
    return {
      // yt-dlp is a Python program, so its file is the first thing that Python is told.
      ytDlp: {
        path: python,
        version,
        leadingArgs: [join(this.folder, SCRIPT), file, join(this.folder, UNPACKED, version)],
        ...(keep && { keep }),
      },
      js: { path: qjs, version: engines.quickjs.version },
      ffmpeg: { path: ffmpeg, version: engines.ffmpeg.version },
      ffprobe: { path: ffprobe, version: engines.ffmpeg.version },
    }
  }

  private async isIntact(version: string): Promise<boolean> {
    try {
      const recorded = await readFile(join(this.folder, version, RECORD), 'utf8')
      return (await engine.sha256(join(this.folder, version, FILE))) === recorded.trim()
    } catch {
      return false
    }
  }

  private async removeUnused(chosen: string[], bundled: string): Promise<void> {
    const removeOthers = async (folder: string, keep: string[], only = /./) => {
      for (const name of await readdir(folder).catch(() => [])) {
        if (keep.includes(name) || !only.test(name)) continue
        await rm(join(folder, name), REMOVE).catch(() => undefined)
      }
    }
    const inUse = [...chosen, bundled]
    await removeOthers(this.folder, ['active.json', SCRIPT, UNPACKED, PLUGINS, ...chosen])
    await removeOthers(join(this.folder, UNPACKED), inUse)
    const caches = inUse.map((version) => `yt-dlp-cache-${version}`)
    await removeOthers(engine.folders().cache, caches, /^yt-dlp-cache-/)
  }

  private async readChoice(): Promise<Choice> {
    try {
      const value = JSON.parse(await readFile(join(this.folder, 'active.json'), 'utf8')) as Choice
      // Versions become folder names, so anything that is not a plain version is dropped.
      return {
        ...(isVersion(value.active) && { active: value.active }),
        ...(isVersion(value.previous) && { previous: value.previous }),
        ...(isVersion(value.stable) && { stable: value.stable }),
      }
    } catch {
      return {}
    }
  }

  private async writeChoice(choice: Choice): Promise<void> {
    const file = join(this.folder, 'active.json')
    await mkdir(this.folder, { recursive: true })
    await writeFile(`${file}.partial`, JSON.stringify(choice, null, 2))
    await rename(`${file}.partial`, file)
  }
}
