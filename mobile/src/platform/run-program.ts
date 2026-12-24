import engine from '../../modules/grabmux-engine'

type Source = 'stdout' | 'stderr'

export interface RunOptions {
  /** Full path of one of the app's own programs. Android refuses any other. */
  file: string
  /** Options chosen by Grabmux. Never put text typed by the user here. */
  args: readonly string[]
  /** Links typed by the user. They are always placed after "--". */
  links?: readonly string[]
  cwd?: string
  timeLimitMs?: number
  log?: { write: (line: string) => void }
  /** Leaves out lines that are not worth keeping in the log. */
  shouldLog?: (line: string, source: Source) => boolean
  onLine?: (line: string, source: Source) => void
}

export interface RunResult {
  /** Exit code, or null if the program was stopped. */
  code: number | null
  reason: 'exited' | 'stopped' | 'time-limit'
}

export interface RunningProgram {
  /** Rejects only if the program could not be started. */
  finished: Promise<RunResult>
  /** Stops the program and everything it started. */
  stop: () => Promise<void>
}

let lastId = 0

/** Starts a program directly, never through a shell. The desktop app has the same function. */
export function runProgram(options: RunOptions): RunningProgram {
  const { file, log, onLine } = options
  const args = [...options.args, ...(options.links ? ['--', ...options.links] : [])]
  log?.write(`> ${JSON.stringify([file, ...args])}`)

  const id = ++lastId
  let reason: RunResult['reason'] = 'exited'
  let ended = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const output = engine.addListener('onOutput', (event) => {
    if (event.id !== id) return
    for (const line of event.lines) {
      if (options.shouldLog?.(line, event.source) ?? true) log?.write(line)
      onLine?.(line, event.source)
    }
  })
  let onExit: (code: number) => void
  const exit = new Promise<number>((resolve) => (onExit = resolve))
  const exits = engine.addListener('onExit', (event) => {
    if (event.id === id) onExit(event.code)
  })

  const started = engine.start(id, file, args, options.cwd ?? null)
  const finished = started
    .then(async (): Promise<RunResult> => {
      const code = await exit
      log?.write(`< ${reason}, code ${code}`)
      return { code: reason === 'exited' ? code : null, reason }
    })
    .finally(() => {
      ended = true
      clearTimeout(timer)
      output.remove()
      exits.remove()
    })

  const stopFor = async (why: 'stopped' | 'time-limit') => {
    await started.catch(() => undefined)
    if (ended) return
    if (reason === 'exited') reason = why
    await engine.stop(id)
    await finished.catch(() => undefined)
  }

  if (options.timeLimitMs !== undefined) {
    timer = setTimeout(() => void stopFor('time-limit'), options.timeLimitMs)
  }
  return { finished, stop: () => stopFor('stopped') }
}
