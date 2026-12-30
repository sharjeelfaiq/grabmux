import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { installRelease } from './install'
import { isIntact, readRecord, type EngineRecord } from './record'
import type { EngineChannel } from '@shared/api'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import {
  BrokenProgram,
  type Program,
  type Programs,
  type UpdatableEngine,
} from '@shared/backend/engines/programs'
import { previewOf, type Fetch, type Release, type Source } from '@shared/backend/engines/releases'
import { compareVersions, isPreview } from '@shared/backend/engines/version'

/** Programs that can be replaced without reinstalling Grabmux. */
export const UPDATABLE_ENGINES = ['yt-dlp', 'deno'] as const satisfies UpdatableEngine[]

/** Updates come from nowhere else. */
export const RELEASES: Record<UpdatableEngine, Source> = {
  'yt-dlp': { repo: 'yt-dlp/yt-dlp', asset: 'yt-dlp.exe' },
  deno: { repo: 'denoland/deno', asset: 'deno-x86_64-pc-windows-msvc.zip' },
}

/** Only yt-dlp has previews. */
export const sourceOf = (name: UpdatableEngine, channel: EngineChannel): Source =>
  name === 'yt-dlp' && channel === 'preview' ? previewOf(RELEASES[name]) : RELEASES[name]

export interface EngineFolders {
  /** Programs that came with the app. Read only. */
  bundled: string
  /** The user's copies: <data>/<name>/<version>/ */
  data: string
}

type Versions = Partial<Record<UpdatableEngine, string>>

/** Stored as active.json. */
interface Choice {
  active: Versions
  /** The version that was in use before, so the user can go back to it. */
  previous: Versions
  /** The stable version to go back to while a preview is in use. */
  stable: Versions
}

const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

/** Keeps the user's yt-dlp and Deno copies and knows where every program is. */
export class EngineStore {
  private isCleanedUp = false

  constructor(private readonly folders: EngineFolders) {}

  /** Installs or repairs what is needed, then returns every program. */
  async prepare(): Promise<Programs> {
    const { active, previous, stable } = await this.readChoice()
    const [ytDlp, deno, ffmpeg] = await Promise.all([
      this.prepareEngine('yt-dlp', active['yt-dlp']),
      this.prepareEngine('deno', active.deno),
      this.bundledRecord('ffmpeg'),
    ])
    if (active['yt-dlp'] !== ytDlp.version || active.deno !== deno.version) {
      await this.writeChoice({
        active: { 'yt-dlp': ytDlp.version, deno: deno.version },
        previous,
        stable,
      })
    }
    // Only at the start, when no download can be using an old version.
    if (!this.isCleanedUp) {
      this.isCleanedUp = true
      await this.removeUnused('yt-dlp', [ytDlp.version, previous['yt-dlp'], stable['yt-dlp']])
      await this.removeUnused('deno', [deno.version, previous.deno])
    }
    const ffmpegProgram = (file: string): Program => ({
      path: join(this.folders.bundled, 'ffmpeg', file),
      version: ffmpeg.version,
    })
    return {
      ytDlp: await this.withKeptPlayers(ytDlp),
      js: deno,
      ffmpeg: ffmpegProgram('ffmpeg.exe'),
      ffprobe: ffmpegProgram('ffprobe.exe'),
    }
  }

  /**
   * Adds a version beside the current one and uses it from the next download on,
   * but only if it passes the test. A running download keeps its own programs.
   */
  async install(
    name: UpdatableEngine,
    release: Release,
    fetch: Fetch,
    test: (programs: Programs) => Promise<void>,
  ): Promise<void> {
    const programs = await this.prepare()
    const folder = this.versionFolder(name, release.version)
    await installRelease(`${name}.exe`, release, folder, fetch)
    try {
      const candidate = this.program(name, release.version)
      await test({ ...programs, [name === 'deno' ? 'js' : 'ytDlp']: candidate })
    } catch (error) {
      await rm(folder, REMOVE).catch(() => undefined)
      throw error
    }
    await this.use(name, release.version)
  }

  /** The version of each engine that the user can go back to. */
  async previousVersions(): Promise<Versions> {
    const { active, previous } = await this.readChoice()
    const usable: Versions = {}
    for (const name of UPDATABLE_ENGINES) {
      const version = previous[name]
      if (!version || version === active[name]) continue
      const bundled = await this.bundledRecord(name)
      // An app update can bring a version that is newer than the previous one.
      if (compareVersions(version, bundled.version) >= 0) usable[name] = version
    }
    return usable
  }

  async usePrevious(name: UpdatableEngine): Promise<void> {
    const version = (await this.previousVersions())[name]
    const folder = version && this.versionFolder(name, version)
    const record = folder && (await readRecord(folder))
    if (!version || !folder || !record || !(await isIntact(folder, record))) {
      throw new Error(`There is no earlier ${name} to go back to`)
    }
    await this.use(name, version)
  }

  /** Goes from a preview of yt-dlp back to the stable version before it, without downloading. */
  async useStable(): Promise<void> {
    const name = 'yt-dlp'
    const bundled = await this.bundledRecord(name)
    const version = (await this.readChoice()).stable[name]
    if (version && compareVersions(version, bundled.version) > 0) {
      const folder = this.versionFolder(name, version)
      const record = await readRecord(folder)
      if (record && (await isIntact(folder, record))) return this.use(name, version)
    }
    // The one that came with Grabmux is always there.
    await this.use(name, bundled.version)
  }

  private async use(name: UpdatableEngine, version: string): Promise<void> {
    const { active, previous, stable } = await this.readChoice()
    const before = active[name]
    await this.writeChoice({
      active: { ...active, [name]: version },
      previous: { ...previous, [name]: before },
      stable: before && !isPreview(before) ? { ...stable, [name]: before } : stable,
    })
  }

  private async removeUnused(name: UpdatableEngine, keep: (string | undefined)[]): Promise<void> {
    const folder = join(this.folders.data, name)
    for (const entry of await readdir(folder)) {
      if (!keep.includes(entry)) await rm(join(folder, entry), REMOVE).catch(() => undefined)
    }
  }

  private async prepareEngine(name: UpdatableEngine, active?: string): Promise<Program> {
    const bundled = await this.bundledRecord(name)
    // A newer copy that arrived with an app update replaces an older one.
    if (active && compareVersions(active, bundled.version) > 0) {
      const dir = this.versionFolder(name, active)
      const record = await readRecord(dir)
      if (record && (await isIntact(dir, record))) return this.program(name, active)
    }
    const dir = this.versionFolder(name, bundled.version)
    if (!(await isIntact(dir, bundled))) await this.restore(name, bundled, dir)
    return this.program(name, bundled.version)
  }

  private async restore(name: UpdatableEngine, record: EngineRecord, dir: string): Promise<void> {
    const source = join(this.folders.bundled, name)
    const partial = `${dir}.partial`
    await rm(partial, { recursive: true, force: true })
    await mkdir(partial, { recursive: true })
    for (const file of Object.keys(record.files)) {
      await copyFile(join(source, file), join(partial, file))
    }
    await copyFile(join(source, 'installed.json'), join(partial, 'installed.json'))
    if (!(await isIntact(partial, record))) {
      await rm(partial, { recursive: true, force: true })
      throw new BrokenProgram(name, `The copy of ${name} that came with Grabmux is damaged.`)
    }
    await rm(dir, { recursive: true, force: true })
    await rename(partial, dir)
  }

  private async bundledRecord(name: string): Promise<EngineRecord> {
    const record = await readRecord(join(this.folders.bundled, name))
    if (!record) throw new BrokenProgram(name)
    return record
  }

  private versionFolder(name: UpdatableEngine, version: string): string {
    return join(this.folders.data, name, version)
  }

  private program(name: UpdatableEngine, version: string): Program {
    return { path: join(this.versionFolder(name, version), `${name}.exe`), version }
  }

  /** Both folders go when this version of yt-dlp goes, because another may prepare the player anew. */
  private async withKeptPlayers(ytDlp: Program): Promise<Program> {
    const folder = this.versionFolder('yt-dlp', ytDlp.version)
    const folders = { cache: join(folder, 'cache'), plugins: join(folder, 'plugins') }
    const keep = await keepPlayers(folders)
    return keep ? { ...ytDlp, keep } : ytDlp
  }

  private async readChoice(): Promise<Choice> {
    try {
      const text = await readFile(join(this.folders.data, 'active.json'), 'utf8')
      const value = JSON.parse(text) as Record<string, unknown> | null
      return {
        active: safeVersions(value),
        previous: safeVersions(value?.['previous']),
        stable: safeVersions(value?.['stable']),
      }
    } catch {
      return { active: {}, previous: {}, stable: {} }
    }
  }

  private async writeChoice({ active, previous, stable }: Choice): Promise<void> {
    const file = join(this.folders.data, 'active.json')
    await writeFile(
      `${file}.partial`,
      JSON.stringify({ ...active, previous, stable }, null, 2) + '\n',
    )
    await rename(`${file}.partial`, file)
  }
}

/** Versions become folder names, so anything that is not a plain version is dropped. */
function safeVersions(value: unknown): Versions {
  const versions: Versions = {}
  for (const name of UPDATABLE_ENGINES) {
    const version = (value as Record<string, unknown> | null | undefined)?.[name]
    if (typeof version === 'string' && /^\d+(\.\d+)*$/.test(version)) versions[name] = version
  }
  return versions
}
