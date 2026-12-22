import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { installRelease } from './install'
import { isIntact, readRecord, type EngineRecord } from './record'
import type { Fetch, Release } from './releases'
import { compareVersions } from './version'

/** Programs that can be replaced without reinstalling Grabmux. */
export const UPDATABLE_ENGINES = ['yt-dlp', 'deno'] as const
export type UpdatableEngine = (typeof UPDATABLE_ENGINES)[number]

export interface Program {
  path: string
  version: string
  /** Placed before every other option. Used by tests to replace YouTube with local files. */
  leadingArgs?: readonly string[]
}

export interface Programs {
  ytDlp: Program
  deno: Program
  ffmpeg: Program
  ffprobe: Program
}

export interface EngineFolders {
  /** Programs that came with the app. Read only. */
  bundled: string
  /** The user's copies: <data>/<name>/<version>/ */
  data: string
}

type ActiveVersions = Partial<Record<UpdatableEngine, string>>

/** Keeps the user's yt-dlp and Deno copies and knows where every program is. */
export class EngineStore {
  constructor(private readonly folders: EngineFolders) {}

  /** Installs or repairs what is needed, then returns every program. */
  async prepare(): Promise<Programs> {
    const active = await this.readActive()
    const [ytDlp, deno, ffmpeg] = await Promise.all([
      this.prepareEngine('yt-dlp', active['yt-dlp']),
      this.prepareEngine('deno', active.deno),
      this.bundledRecord('ffmpeg'),
    ])
    if (active['yt-dlp'] !== ytDlp.version || active.deno !== deno.version) {
      await this.writeActive({ 'yt-dlp': ytDlp.version, deno: deno.version })
    }
    const ffmpegProgram = (file: string): Program => ({
      path: join(this.folders.bundled, 'ffmpeg', file),
      version: ffmpeg.version,
    })
    return {
      ytDlp,
      deno,
      ffmpeg: ffmpegProgram('ffmpeg.exe'),
      ffprobe: ffmpegProgram('ffprobe.exe'),
    }
  }

  /**
   * Adds a version beside the current one and uses it from the next download on.
   * A running download keeps the programs it started with.
   */
  async install(name: UpdatableEngine, release: Release, fetch: Fetch): Promise<void> {
    await installRelease(`${name}.exe`, release, this.versionFolder(name, release.version), fetch)
    await this.writeActive({ ...(await this.readActive()), [name]: release.version })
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
      throw new Error(`The copy of ${name} that came with Grabmux is damaged. Reinstall Grabmux.`)
    }
    await rm(dir, { recursive: true, force: true })
    await rename(partial, dir)
  }

  private async bundledRecord(name: string): Promise<EngineRecord> {
    const record = await readRecord(join(this.folders.bundled, name))
    if (!record) throw new Error(`Grabmux is missing ${name}. Reinstall Grabmux.`)
    return record
  }

  private versionFolder(name: UpdatableEngine, version: string): string {
    return join(this.folders.data, name, version)
  }

  private program(name: UpdatableEngine, version: string): Program {
    return { path: join(this.versionFolder(name, version), `${name}.exe`), version }
  }

  private async readActive(): Promise<ActiveVersions> {
    try {
      const value: unknown = JSON.parse(
        await readFile(join(this.folders.data, 'active.json'), 'utf8'),
      )
      const active: ActiveVersions = {}
      for (const name of UPDATABLE_ENGINES) {
        const version = (value as Record<string, unknown> | null)?.[name]
        if (typeof version === 'string' && /^\d+(\.\d+)*$/.test(version)) active[name] = version
      }
      return active
    } catch {
      return {}
    }
  }

  private async writeActive(active: ActiveVersions): Promise<void> {
    const file = join(this.folders.data, 'active.json')
    await writeFile(`${file}.partial`, JSON.stringify(active, null, 2) + '\n')
    await rename(`${file}.partial`, file)
  }
}
