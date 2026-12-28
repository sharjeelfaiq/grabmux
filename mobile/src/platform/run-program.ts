import {
  commandOf,
  type RunningProgram,
  type RunOptions,
  type RunResult,
} from '@shared/backend/common/running'
import engine from '../../modules/grabmux-engine'

let lastId = 0

/** Starts a program directly, never through a shell. The desktop app has the same function. */
export function runProgram(options: RunOptions): RunningProgram {
  const { file, log, onLine } = options
  const { args, shown } = commandOf(options)
  log?.write(shown)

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

  const started = engine.start(
    id,
    file,
    args,
    options.cwd ?? null,
    options.env ?? {},
    options.input ?? null,
  )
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
