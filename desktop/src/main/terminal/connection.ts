import { connect, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import { PassThrough, type Readable } from 'node:stream'

// How Grabmux and the small program grabmux.exe talk to each other. command/grabmux.cs is the other
// side. Each message is one line: a letter, and behind it the text in base64.

/** The name that grabmux.exe gave its pipe, which nobody can guess. */
const SWITCH = /^--terminal=([0-9a-f]{32})$/

/** What stands after "--" is an address from outside, see video-link.ts. */
export function terminalIn(args: readonly string[]): string | undefined {
  const end = args.indexOf('--')
  const own = end < 0 ? args : args.slice(0, end)
  return own.map((arg) => SWITCH.exec(arg)?.[1]).find((id) => id !== undefined)
}

/** A person can type no more, and an AI app has no reason to send more. */
const LONGEST_LINE = 1_000_000
const PATIENCE_MS = 10_000
const TOO_LATE = 'too late'

/** What was typed, and where. */
export interface Typed {
  args: string[]
  /** The folder in which it was typed. */
  folder: string
  /** Somebody can see the progress. */
  isWatched: boolean
}

const encode = (text: string) => Buffer.from(text, 'utf8').toString('base64')
const decode = (text: string) => Buffer.from(text, 'base64').toString('utf8')

/** The terminal in which grabmux.exe was started. */
export class Terminal {
  /** Aborted by Ctrl+C, and when the terminal is closed. */
  readonly closed: AbortSignal
  private constructor(
    private readonly socket: Socket,
    readonly typed: Typed,
    /** What another program writes to grabmux.exe, line by line. */
    readonly input: Readable,
    private readonly stopping: AbortController,
  ) {
    this.closed = stopping.signal
  }

  static async open(id: string): Promise<Terminal> {
    const socket = connect(`\\\\.\\pipe\\grabmux-${id}`)
    const stopping = new AbortController()
    const typed: Typed = { args: [], folder: '', isWatched: false }
    // Lines can come before anybody reads them.
    const input = new PassThrough()
    let length = 0
    socket.on('data', (data) => {
      length = data.includes(10) ? 0 : length + data.length
      if (length > LONGEST_LINE) socket.destroy()
    })
    // The end follows, and says the same.
    socket.on('error', () => undefined)
    socket.once('close', () => {
      input.end()
      stopping.abort()
    })
    const isReady = new Promise<void>((done, fail) => {
      const limit = setTimeout(() => socket.destroy(), PATIENCE_MS)
      socket.once('close', () => fail(new Error('The terminal is gone')))
      createInterface({ input: socket, crlfDelay: Infinity }).on('line', (line) => {
        const text = decode(line.slice(1))
        switch (line[0]) {
          case 'a':
            return void typed.args.push(text)
          case 'f':
            return void (typed.folder = text)
          case 'w':
            return void (typed.isWatched = true)
          case 'g':
            clearTimeout(limit)
            return done()
          case 's':
            return stopping.abort()
          case 't':
            return stopping.abort(TOO_LATE)
          case 'i':
            return void input.write(`${text}\n`)
        }
      })
    })
    await isReady
    return new Terminal(socket, typed, input, stopping)
  }

  /** Stopped, because the time is over that a script allows. */
  get isTooLate(): boolean {
    return this.stopping.signal.reason === TOO_LATE
  }

  /** The answer, which another program may read. */
  print(line: string): void {
    this.send('o', `${line}\n`)
  }

  /** Everything else that a person may want to know. */
  say(line: string): void {
    this.send('e', `${line}\n`)
  }

  /** One line that is replaced by the next one. */
  showProgress(line: string): void {
    if (this.typed.isWatched) this.send('p', line)
  }

  /** The number tells other programs whether it worked. */
  end(code: number): Promise<void> {
    return new Promise((done) => {
      this.socket.once('close', () => done())
      if (this.socket.destroyed) return done()
      this.send('x', String(code))
      this.socket.end()
    })
  }

  private send(kind: string, text: string): void {
    if (this.socket.writable) this.socket.write(`${kind}${encode(text)}\n`)
  }
}
