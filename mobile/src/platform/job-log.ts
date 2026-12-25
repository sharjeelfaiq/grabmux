import { hidePrivateText } from '@shared/backend/private-text'
import { dirname } from 'node:path'
import engine from '../../modules/grabmux-engine'

const WRITE_EVERY_MS = 300

/** One text file with everything the programs of one job printed. */
export class JobLog {
  private waiting = ''
  private timer: ReturnType<typeof setTimeout> | undefined
  /** Each write waits for the one before, so that the lines keep their order. */
  private written: Promise<void>
  private isClosed = false

  constructor(
    readonly path: string,
    /** What the user searched for, which must not be written down. */
    private readonly words?: string,
  ) {
    // A full phone must not stop the app because a log line cannot be saved.
    this.written = engine
      .makeFolder(dirname(path))
      .then(() => engine.writeText(path, '', false))
      .catch(() => undefined)
  }

  write(line: string): void {
    if (this.isClosed) return
    this.waiting += `${hidePrivateText(line, this.words)}\n`
    this.timer ??= setTimeout(() => this.save(), WRITE_EVERY_MS)
  }

  close(): Promise<void> {
    this.isClosed = true
    clearTimeout(this.timer)
    this.save()
    return this.written
  }

  private save(): void {
    this.timer = undefined
    const text = this.waiting
    this.waiting = ''
    if (!text) return
    this.written = this.written
      .then(() => engine.writeText(this.path, text, true))
      .catch(() => undefined)
  }
}
