import { createHash } from 'node:crypto'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { SelfTestError } from '@shared/backend/engines/programs'
import { selfTest } from '../../src/main/engines/self-test'
import { type Programs } from '@shared/backend/engines/programs'
import { EngineStore } from '../../src/main/engines/store'

let root: string
let store: EngineStore
let programs: Programs
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-broken-'))
  const bundled = join(import.meta.dirname, '../../vendor')
  store = new EngineStore({ bundled, data: join(root, 'data') })
  programs = await store.prepare()
})
afterAll(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }))

it('passes the engines that come with Grabmux', async () => {
  await selfTest(programs)
})

it('refuses a version that is not what it says', async () => {
  const ytDlp = { ...programs.ytDlp, version: '2027.01.05' }
  await expect(selfTest({ ...programs, ytDlp })).rejects.toThrow(SelfTestError)
})

it('rolls back a deliberately broken engine that has a valid checksum', async () => {
  // A real Windows program with the right checksum that is not yt-dlp.
  const broken = join(root, 'broken.exe')
  copyFileSync(join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'where.exe'), broken)
  const content = readFileSync(broken)
  const server = createServer((_request, response) => response.end(content))
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  try {
    const release = {
      version: '2099.01.01',
      url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/yt-dlp.exe`,
      bytes: content.length,
      sha256: createHash('sha256').update(content).digest('hex'),
    }
    await expect(store.install('yt-dlp', release, fetch, selfTest)).rejects.toThrow(SelfTestError)
  } finally {
    server.closeAllConnections()
    server.close()
  }
  const after = await store.prepare()
  expect(after.ytDlp).toEqual(programs.ytDlp)
  await selfTest(after)
})
