import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { LogFiles } from '@shared/backend/problems/log-files'

let folder: string
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), 'grabmux-logs-'))))
afterEach(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))
const names = () => readdirSync(folder)

it(
  'keeps the newest 200 logs after 500 readings, and those that are still written',
  { timeout: 30_000 },
  async () => {
    writeFileSync(join(folder, 'cleaned-1'), '')
    const logs = new LogFiles(folder)
    const running = logs.open('running')
    // Another file of this folder is no log.
    writeFileSync(join(folder, 'notes.txt'), '')
    let last = running
    for (let count = 0; count < 500; count++) {
      last = logs.open(`read-${count}`)
      last.write('One line')
      await last.close()
    }
    await expect.poll(() => names().length).toBeLessThanOrEqual(203)
    expect(names()).toEqual(expect.arrayContaining([basename(last.path), 'notes.txt']))
    expect(names()).toContain(basename(running.path))
    expect(names()).not.toContain(expect.stringMatching(/-read-1\.log$/))
    await running.close()
  },
)

it('keeps no more than 50 MB, beginning with the oldest', async () => {
  writeFileSync(join(folder, 'cleaned-1'), '')
  const large = Buffer.alloc(20 * 1024 ** 2)
  for (const [place, name] of ['oldest', 'older', 'newer'].entries()) {
    writeFileSync(join(folder, `${1000000000000 + place}-${name}.log`), large)
  }
  const log = new LogFiles(folder).open('read')
  await expect
    .poll(names)
    .toEqual([
      expect.stringMatching(/older/),
      expect.stringMatching(/newer/),
      basename(log.path),
      'cleaned-1',
    ])
  await log.close()
})

it('deletes the logs of earlier versions once, because they can hold private addresses', async () => {
  const old = join(folder, '1000000000000-old.log')
  writeFileSync(old, 'https://kites.example/k3y')
  writeFileSync(join(folder, 'notes.txt'), '')
  const log = new LogFiles(folder).open('read')
  await expect
    .poll(() => names().toSorted())
    .toEqual([basename(log.path), 'cleaned-1', 'notes.txt'])
  await log.close()
  // From now on they stay.
  writeFileSync(old, '')
  const next = new LogFiles(folder).open('next')
  await next.close()
  expect(names()).toContain(basename(old))
})
