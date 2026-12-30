/**
 * Runs tests inside the app on an emulator, because only there are the real programs, files and
 * services of Android. The results go to Android's log, where scripts/emulator reads them.
 */
import type { RunningProgram, RunOptions } from '@shared/backend/common/running'
import { runProgram } from '../../src/platform/run-program'

interface Test {
  name: string
  run: () => Promise<void>
}
const tests: Test[] = []

export const test = (name: string, run: () => Promise<void>): void => void tests.push({ name, run })

/** What the test that runs now has started, by what it does. */
const running = new Map<RunningProgram, string>()

/** Runs a program for a test. It is stopped when the test runs into its limit. */
export function startProgram(options: RunOptions): RunningProgram {
  const program = runProgram(options)
  running.set(program, [options.file.split('/').at(-1), ...(options.args ?? [])].join(' '))
  const forget = () => void running.delete(program)
  program.finished.then(forget, forget)
  return program
}

/** Stops the test if something is not as it should be. */
export function check(isRight: unknown, what: string): asserts isRight {
  if (!isRight) throw new Error(what)
}

export function same(actual: unknown, expected: unknown, what = 'The value'): void {
  const [a, b] = [actual, expected].map((value) => JSON.stringify(value))
  if (a !== b) throw new Error(`${what} is ${a}, not ${b}`)
}

export const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export async function until(isReady: () => unknown, what: string, ms = 30_000): Promise<void> {
  const end = Date.now() + ms
  while (!(await isReady())) {
    if (Date.now() > end) throw new Error(`${what} did not happen within ${ms} ms`)
    await pause(50)
  }
}

const TEST_LIMIT_MS = 120_000
/** For a test to come to its end after its programs were stopped. */
const LAST_MS = 10_000
const report = (line: object) => console.log(`DEVICE-TEST ${JSON.stringify(line)}`)

/** Fails after the limit, and says what was still running. Leaves nothing behind for the next test. */
async function runOne(run: () => Promise<void>, limitMs: number): Promise<void> {
  const test = run()
  const isOver = await Promise.race([test.then(() => true), pause(limitMs).then(() => false)])
  if (isOver) return
  const still = [...running.values()].map((what) => what.slice(0, 300))
  await Promise.allSettled([...running.keys()].map((program) => program.stop()))
  await Promise.race([test.catch(() => undefined), pause(LAST_MS)])
  throw new Error(`It took too long. Still running: ${still.join(' | ') || 'no program'}`)
}

export async function runAll(limitMs = TEST_LIMIT_MS): Promise<void> {
  let failed = 0
  for (const { name, run } of tests) {
    const start = Date.now()
    try {
      await runOne(run, limitMs)
      report({ name, passed: true, ms: Date.now() - start })
    } catch (error) {
      failed++
      const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
      report({ name, passed: false, ms: Date.now() - start, text: text.slice(0, 1500) })
    }
  }
  report({ end: true, total: tests.length, failed })
}
