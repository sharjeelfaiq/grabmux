import { createWriteStream, mkdirSync, type WriteStream } from 'node:fs'
import { dirname } from 'node:path'
import { hidePrivateText } from '@shared/backend/common/private-text'

/** One text file with everything the programs of one job printed. */
export class JobLog {
  private readonly stream: WriteStream
  private failed = false

  constructor(
    readonly path: string,
    /** What the user searched for, which must not be written down. */
    private readonly words?: string,
  ) {
    mkdirSync(dirname(path), { recursive: true })
    this.stream = createWriteStream(path, { flags: 'a' })
    // A full disk must not stop the app because a log line cannot be saved.
    this.stream.on('error', () => (this.failed = true))
  }

  write(line: string): void {
    if (this.isOpen) this.stream.write(`${hidePrivateText(line, this.words)}\n`)
  }

  get isOpen(): boolean {
    return !this.failed && !this.stream.writableEnded
  }

  close(): Promise<void> {
    return new Promise((done) => {
      if (this.failed || this.stream.closed) return done()
      this.stream.once('close', () => done())
      this.stream.end()
    })
  }
}
