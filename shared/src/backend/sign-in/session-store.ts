import { randomUUID } from 'node:crypto'
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SignInSite } from '@shared/facts/sites/sites'
import { onlyOf, sessionProblem } from './session-file'

const SAVED = 'session.bin'
const REMOVE = { force: true, maxRetries: 5, retryDelay: 100 }
/** A cookie file is a few kilobytes. Anything much larger is another file. */
const MAX_BYTES = 1024 * 1024

/** Files that are encrypted with a key that Windows or Android keeps for the user. */
export interface SecretFiles {
  write: (file: string, text: string) => Promise<void>
  read: (file: string) => Promise<string>
}

/** Keeps the optional sign-in for one site. Its content must never reach a log or the window. */
export class SessionStore {
  /** Changes when a sign-in is added or deleted, so an old one is never written back. */
  private generation = 0

  constructor(
    private readonly folder: string,
    private readonly secrets: SecretFiles,
    private readonly site: SignInSite = 'youtube',
  ) {}

  /** Removes readable copies that a crash may have left behind. */
  async cleanUp(): Promise<void> {
    const names = await readdir(this.folder).catch(() => [])
    for (const name of names) if (name !== SAVED) await rm(join(this.folder, name), REMOVE)
  }

  async isSaved(): Promise<boolean> {
    return stat(join(this.folder, SAVED)).then(Boolean, () => false)
  }

  /** Answers with the reason if the file cannot be used, or null. */
  async add(file: string): Promise<string | null> {
    try {
      if ((await stat(file)).size > MAX_BYTES) return 'This is not a cookie file: it is too large.'
      const text = onlyOf(this.site, (await readFile(file, 'utf8')).replace(/^\uFEFF/, ''))
      const problem = sessionProblem(text, this.site)
      if (problem)
        return `This file cannot be used: ${problem}. Follow the steps again to make a new one.`
      this.generation++
      await this.save(text)
      return null
    } catch {
      return 'The sign-in could not be read or saved. Check the file and try again.'
    }
  }

  async delete(): Promise<void> {
    this.generation++
    await rm(join(this.folder, SAVED), REMOVE)
    await this.cleanUp()
  }

  /**
   * Lets one program run use the sign-in. yt-dlp can only read cookies from a plain
   * file, so there is one for exactly as long as the run lasts. A site renews its
   * cookies, so what yt-dlp leaves in that file replaces the saved sign-in.
   */
  async use<T>(run: (cookieFile: string | undefined) => Promise<T>): Promise<T> {
    const text = await this.read()
    if (text === undefined) return run(undefined)
    const generation = this.generation
    const file = join(this.folder, `${randomUUID()}.txt`)
    try {
      await writeFile(file, text, { flag: 'wx' })
      const result = await run(file)
      const renewed = await readFile(file, 'utf8').catch(() => text)
      const isBetter = renewed !== text && !sessionProblem(renewed, this.site)
      if (isBetter && generation === this.generation)
        await this.save(renewed).catch(() => undefined)
      return result
    } finally {
      await rm(file, REMOVE).catch(() => undefined)
    }
  }

  private async read(): Promise<string | undefined> {
    const file = join(this.folder, SAVED)
    if (!(await this.isSaved())) return undefined
    // Unreadable after a new installation, for example. Then Grabmux works signed out.
    return this.secrets.read(file).catch(() => undefined)
  }

  private async save(text: string): Promise<void> {
    await mkdir(this.folder, { recursive: true })
    const partial = join(this.folder, `${randomUUID()}.partial`)
    await this.secrets.write(partial, text)
    await rename(partial, join(this.folder, SAVED))
  }
}
