import { spawn } from 'node:child_process'
import { expect, it } from 'vitest'
import { askWindows } from '../../../src/main/app/quiet'

/** Asks a program that says this in place of Windows. */
const ask = (script: string) =>
  askWindows(() =>
    spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'pipe', 'ignore'] }),
  )()

it('believes only the answers that it knows', async () => {
  expect(await ask('console.log("quiet")')).toBe('quiet')
  expect(await ask('console.log("something else"); console.log("free")')).toBe('free')
  expect(await ask('console.log("")')).toBe('unknown')
  expect(await ask('process.exit(1)')).toBe('unknown')
})

it('does not wait for ever, and knows nothing without the program', async () => {
  expect(await ask('setInterval(() => {}, 1000)')).toBe('unknown')
  expect(await askWindows(() => spawn('there-is-no-such-program'))()).toBe('unknown')
}, 10_000)

// Which of the two it is depends on the computer: those of GitHub have Do not disturb on.
it.runIf(process.platform === 'win32')(
  'gets an answer from Windows itself',
  async () => {
    expect(['free', 'quiet']).toContain(await askWindows()())
  },
  10_000,
)
