import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { JobLog } from '@platform/job-log'

const MOST_FILES = 200
/** Has a new name whenever logs of earlier versions may hold more than they should. */
const CLEANED = 'cleaned-1'
const MOST_BYTES = 50 * 1024 ** 2

/** The folder with the logs. Only the newest ones stay, so that they never fill the drive. */
export class LogFiles {
  private running: JobLog[] = []
  /** Of the finished ones, which do not change any more. */
  private readonly sizes = new Map<string, number>()
  private isTidying = false
  private isNew = true
  private readonly start = Date.now()

  constructor(private readonly folder: string) {
    void this.tidyAll()
  }

  open(name: string, words?: string): JobLog {
    const log = new JobLog(join(this.folder, `${Date.now()}-${name}.log`), words)
    this.running = [...this.running.filter(({ isOpen }) => isOpen), log]
    this.isNew = true
    if (!this.isTidying) void this.tidyAll()
    return log
  }

  /** How many jobs are writing one. */
  get openNow(): number {
    return this.running.filter(({ isOpen }) => isOpen).length
  }

  private async tidyAll(): Promise<void> {
    this.isTidying = true
    while (this.isNew) {
      this.isNew = false
      // A log that cannot be deleted now is tried again with the next one.
      await this.tidy().catch(() => undefined)
    }
    this.isTidying = false
  }

  private async tidy(): Promise<void> {
    await mkdir(this.folder, { recursive: true })
    const found = await readdir(this.folder)
    // Their names begin with the time.
    let names = found.filter((name) => /^\d+-.*\.log$/.test(name))
    if (!found.includes(CLEANED)) {
      const [old, own] = [true, false].map((isOld) =>
        names.filter((name) => parseInt(name, 10) < this.start === isOld),
      )
      for (const name of old!) await rm(join(this.folder, name), { force: true })
      await writeFile(join(this.folder, CLEANED), '')
      names = own!
    }
    const used = new Set(this.running.map(({ path }) => path))
    let bytes = 0
    for (const [place, name] of names.sort().reverse().entries()) {
      const path = join(this.folder, name)
      if (used.has(path)) continue
      bytes += this.sizes.get(name) ?? (await this.sizeOf(name, path))
      if (place < MOST_FILES && bytes <= MOST_BYTES) continue
      this.sizes.delete(name)
      await rm(path, { force: true })
    }
  }

  private async sizeOf(name: string, path: string): Promise<number> {
    const { size } = await stat(path)
    this.sizes.set(name, size)
    return size
  }
}
