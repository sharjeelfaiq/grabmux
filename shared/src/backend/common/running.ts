type OutputSource = 'stdout' | 'stderr'

export interface RunOptions {
  /** Full path of a program that belongs to Grabmux. */
  file: string
  /** Options chosen by Grabmux. Never put text typed by the user here. */
  args: readonly string[]
  /** Like args, for what must never stand in a log, such as the password of a video. */
  secretArgs?: readonly string[]
  /** Links typed by the user. They are always placed after "--". */
  links?: readonly string[]
  /** A saved file that goes into the program, where programs cannot open it themselves. */
  input?: string | undefined
  cwd?: string
  /** Added to what every program gets. It never stands in a log. */
  env?: Readonly<Record<string, string>>
  timeLimitMs?: number
  log?: { write: (line: string) => void }
  /** Leaves out lines that are not worth keeping in the log. */
  shouldLog?: (line: string, source: OutputSource) => boolean
  onLine?: (line: string, source: OutputSource) => void
}

/** The whole command, and how it stands in the log. */
export function commandOf({ file, args, secretArgs = [], links }: RunOptions) {
  const end = links ? ['--', ...links] : []
  const shown = [file, ...args, ...secretArgs.map(() => 'HIDDEN'), ...end]
  return { args: [...args, ...secretArgs, ...end], shown: `> ${JSON.stringify(shown)}` }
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
