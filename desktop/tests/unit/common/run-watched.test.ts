import { mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { RunOptions, RunResult } from '@shared/backend/common/running'
import { HUNG, runWatched } from '@shared/backend/common/run-watched'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'

/** Programs that do only what the test says. */
const programs = vi.hoisted(
  () => [] as { say: (line: string) => void; end: (code?: number) => void }[],
)
vi.mock('@platform/run-program', () => ({
  runProgram: (options: RunOptions) => {
    let end: (result: RunResult) => void
    const finished = new Promise<RunResult>((resolve) => (end = resolve))
    programs.push({
      say: (line) => options.onLine?.(line, 'stdout'),
      end: (code = 0) => end({ code, reason: 'exited' }),
    })
    return { finished, stop: async () => end({ code: null, reason: 'stopped' }) }
  },
}))

let folder: string
beforeEach(() => {
  programs.length = 0
  folder = mkdtempSync(join(tmpdir(), 'grabmux-watched-'))
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

/** The files are real, so each look needs a moment. */
async function pass(minutes: number, each: () => void = () => undefined) {
  for (let i = 0; i < minutes; i++) {
    each()
    vi.advanceTimersByTime(60_000)
    await new Promise((done) => setTimeout(done, 15))
  }
}
function run() {
  const lines: string[] = []
  const beforeAgain = vi.fn(() => Promise.resolve())
  const program = runWatched({
    ...{ file: 'x.exe', args: [], folder, beforeAgain },
    onLine: (line) => lines.push(line),
  })
  const ended = vi.fn()
  void program.finished.then(ended)
  return { program, lines, beforeAgain, ended }
}

it('ends a program that does nothing, tries it once more, and then says so', async () => {
  const { program, lines, beforeAgain, ended } = run()
  await pass(9)
  expect(programs).toHaveLength(1)
  await pass(3)
  expect([programs.length, beforeAgain.mock.calls.length]).toEqual([2, 1])
  await pass(12)
  expect(ended).toHaveBeenCalledWith({ code: 1, reason: 'exited' })
  await program.finished
  expect(programs).toHaveLength(2)
  expect(lines).toEqual([HUNG])
  expect(classifyFailure(`ERROR: The read operation timed out\n${HUNG}`)).toBe('stuck')
})

it('takes the result of the second try', async () => {
  const { program, lines } = run()
  await pass(12)
  programs[1]!.end()
  expect(await program.finished).toEqual({ code: 0, reason: 'exited' })
  expect(lines).toEqual([])
})

it.each([
  ['its file grows', (i: number) => writeFileSync(join(folder, 'video.mkv'), 'x'.repeat(i))],
  ['it says something', () => programs[0]!.say('[download] 1%')],
  ['FFmpeg gets on', (i: number) => programs[0]!.say(`out_time_us=${i}`)],
])('lets it work for hours while %s', async (_, sign) => {
  const { ended } = run()
  let minute = 0
  await pass(60, () => sign(++minute))
  expect([programs.length, ended.mock.calls.length]).toEqual([1, 0])
})

it('sees through the lines that FFmpeg repeats while it is stuck', async () => {
  run()
  await pass(12, () => {
    for (const line of ['out_time_us=5', 'speed=0.1x', 'progress=continue']) programs[0]!.say(line)
  })
  expect(programs).toHaveLength(2)
})

it('gives more time where a large file may be read once more without a word', async () => {
  // Windows only notes the size, and writes nothing.
  writeFileSync(join(folder, 'video.mkv'), '')
  truncateSync(join(folder, 'video.mkv'), 1200 * 1024 * 1024)
  run()
  await pass(18)
  expect(programs).toHaveLength(1)
  await pass(6)
  expect(programs).toHaveLength(2)
})

it('ends for good when the user stops it', async () => {
  const { program } = run()
  await pass(12)
  await program.stop()
  expect(await program.finished).toEqual({ code: null, reason: 'stopped' })
  expect(programs).toHaveLength(2)
})

it('tries once more when Android ends it, and then names it', async () => {
  const { program, lines } = run()
  programs[0]!.end(137)
  await vi.waitFor(() => expect(programs).toHaveLength(2))
  programs[1]!.end(137)
  expect(await program.finished).toEqual({ code: 1, reason: 'exited' })
  expect(lines).toEqual([HUNG])
  // Any other end is an answer.
  const other = run()
  programs[2]!.end(1)
  expect(await other.program.finished).toEqual({ code: 1, reason: 'exited' })
  expect(programs).toHaveLength(3)
})
