import { execFile, spawn } from 'node:child_process'
import { extname, isAbsolute, join } from 'node:path'
import { createInterface } from 'node:readline'
import type { Readable } from 'node:stream'
import type { RunOptions, RunningProgram, RunResult } from '@shared/backend/running'
import { makeProgramFolder } from './program-folder'

/** Starts a program directly, never through a shell. */
export function runProgram(options: RunOptions): RunningProgram & { pid: number | undefined } {
  const { file, log, onLine } = options
  // Windows runs .bat and .cmd files through a shell, so only .exe is allowed.
  if (!isAbsolute(file) || extname(file).toLowerCase() !== '.exe') {
    throw new Error(`Refusing to run ${file}: a full path to an .exe file is required`)
  }
  const args = [...options.args, ...(options.links ? ['--', ...options.links] : [])]
  log?.write(`> ${JSON.stringify([file, ...args])}`)

  const temporary = makeProgramFolder()
  const child = spawn(file, args, {
    cwd: options.cwd,
    env: temporary.env,
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let reason: RunResult['reason'] = 'exited'
  let ended = false
  let timer: NodeJS.Timeout | undefined

  const read = (stream: Readable, source: 'stdout' | 'stderr') =>
    new Promise<void>((done) => {
      const lines = createInterface({ input: stream, crlfDelay: Infinity })
      lines.on('line', (line) => {
        if (options.shouldLog?.(line, source) ?? true) log?.write(line)
        onLine?.(line, source)
      })
      lines.once('close', () => done())
    })
  const output = Promise.all([read(child.stdout, 'stdout'), read(child.stderr, 'stderr')])

  const exit = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code) => resolve(code))
  })

  const finished = exit
    .then(async (code): Promise<RunResult> => {
      await output
      log?.write(`< ${reason}, code ${code}`)
      return { code: reason === 'exited' ? code : null, reason }
    })
    .finally(async () => {
      ended = true
      clearTimeout(timer)
      await temporary.remove()
    })

  const stopFor = async (why: 'stopped' | 'time-limit') => {
    if (ended || child.pid === undefined) return
    if (reason === 'exited') reason = why
    await stopTree(child.pid)
    await finished.catch(() => undefined)
  }

  if (options.timeLimitMs !== undefined) {
    timer = setTimeout(() => void stopFor('time-limit'), options.timeLimitMs)
  }

  return { pid: child.pid, finished, stop: () => stopFor('stopped') }
}

function stopTree(pid: number): Promise<void> {
  const taskkill = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'taskkill.exe')
  return new Promise((done) => {
    // It also fails when the program has just ended by itself, which is fine.
    execFile(taskkill, ['/PID', String(pid), '/T', '/F'], { windowsHide: true }, () => done())
  })
}
