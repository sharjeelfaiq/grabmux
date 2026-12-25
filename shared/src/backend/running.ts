export type OutputSource = 'stdout' | 'stderr'

export interface RunOptions {
  /** Full path of a program that belongs to Grabmux. */
  file: string
  /** Options chosen by Grabmux. Never put text typed by the user here. */
  args: readonly string[]
  /** Links typed by the user. They are always placed after "--". */
  links?: readonly string[]
  cwd?: string
  timeLimitMs?: number
  log?: { write: (line: string) => void }
  /** Leaves out lines that are not worth keeping in the log. */
  shouldLog?: (line: string, source: OutputSource) => boolean
  onLine?: (line: string, source: OutputSource) => void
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
