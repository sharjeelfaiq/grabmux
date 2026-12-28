import { spawn } from 'node:child_process'
import { expect, it } from 'vitest'
import type { Connection } from '@shared/backend/internet/connection'
import { connectionOf, startWatching, watchMetered } from '../../../src/main/internet/metered'

it.each([
  ['0', 'unknown'],
  ['1', 'free'],
  ['2', 'costs-data'],
  ['3', 'costs-data'],
  ['something else', 'unknown'],
])('understands what Windows says: %s is %s', (cost, connection) => {
  expect(connectionOf(cost)).toBe(connection)
})

/** Watches a program that says this in place of Windows. */
function watch(script: string) {
  const said: Connection[] = []
  let child: ReturnType<typeof spawn> | undefined
  const stop = watchMetered(() => {
    child = spawn(process.execPath, ['-e', script], { stdio: ['ignore', 'pipe', 'ignore'] })
    return child
  })((connection) => said.push(connection))
  return { said, stop, child: () => child! }
}

it('tells each change, and "unknown" when it cannot ask any more', async () => {
  const { said } = watch('console.log(1); console.log(2)')
  await expect.poll(() => said.at(-1)).toBe('unknown')
  expect(said).toEqual(['free', 'costs-data', 'unknown'])
})

it('ends the program when nobody wants to know any more', async () => {
  const { said, stop, child } = watch('console.log(1); setInterval(() => {}, 1000)')
  await expect.poll(() => said).toEqual(['free'])
  stop()
  await expect.poll(() => child().signalCode ?? child().exitCode).not.toBeNull()
  expect(said).toEqual(['free'])
})

// The computers of GitHub have a usual connection, or Windows does not know what it is.
it.runIf(process.platform === 'win32')(
  'gets an answer from Windows itself',
  async () => {
    const said: Connection[] = []
    let child: ReturnType<typeof startWatching> | undefined
    const stop = watchMetered(() => (child = startWatching()))((connection) =>
      said.push(connection),
    )
    await expect.poll(() => said.length, { timeout: 20_000 }).toBeGreaterThan(0)
    expect(['free', 'unknown']).toContain(said[0])
    // It is still watching.
    expect(child?.exitCode).toBeNull()
    stop()
  },
  25_000,
)
