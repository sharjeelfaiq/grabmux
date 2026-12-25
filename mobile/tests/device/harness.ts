/**
 * Runs tests inside the app on an emulator, because only there are the real programs, files and
 * services of Android. The results go to Android's log, where scripts/emulator reads them.
 */
interface Test {
  name: string
  run: () => Promise<void>
}
const tests: Test[] = []

export const test = (name: string, run: () => Promise<void>): void => void tests.push({ name, run })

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
const report = (line: object) => console.log(`DEVICE-TEST ${JSON.stringify(line)}`)

export async function runAll(): Promise<void> {
  let failed = 0
  for (const { name, run } of tests) {
    const start = Date.now()
    try {
      await Promise.race([
        run(),
        pause(TEST_LIMIT_MS).then(() => Promise.reject(new Error('It took too long'))),
      ])
      report({ name, passed: true, ms: Date.now() - start })
    } catch (error) {
      failed++
      const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)
      report({ name, passed: false, ms: Date.now() - start, text: text.slice(0, 1500) })
    }
  }
  report({ end: true, total: tests.length, failed })
}
