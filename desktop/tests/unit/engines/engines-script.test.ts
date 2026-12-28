import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import engines from '../../../engines.json'
import { assertLgplBuild, installEngine } from '../../../scripts/engines'

const body = 'pretend program'
const goodSum = createHash('sha256').update(body).digest('hex')
let server: Server
let url: string
let requests = 0
let vendor: string

beforeAll(async () => {
  server = createServer((request, response) => {
    requests++
    response.statusCode = request.url === '/missing.exe' ? 404 : 200
    response.end(body)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => server.close())
beforeEach(() => {
  requests = 0
  vendor = mkdtempSync(join(tmpdir(), 'grabmux-vendor-'))
})
afterEach(() => rmSync(vendor, { recursive: true, force: true }))

const source = (sum = goodSum, file = 'tool.exe') => ({
  version: '1',
  url: `${url}/${file}`,
  sha256: sum,
  files: [file],
})

describe('installEngine', () => {
  it('installs a matching file once and repairs a changed one', async () => {
    expect(await installEngine(vendor, 'tool', source())).toBe(true)
    expect(await installEngine(vendor, 'tool', source())).toBe(false)
    expect(requests).toBe(1)

    const file = join(vendor, 'tool', 'tool.exe')
    writeFileSync(file, 'damaged')
    expect(await installEngine(vendor, 'tool', source())).toBe(true)
    expect(readFileSync(file, 'utf8')).toBe(body)
  })

  it('stops on a wrong checksum and keeps nothing', async () => {
    await expect(installEngine(vendor, 'tool', source('0'.repeat(64)))).rejects.toThrow(
      'Wrong checksum',
    )
    expect(existsSync(join(vendor, 'tool'))).toBe(false)
    expect(readdirSync(vendor)).toEqual([])
  })

  it('stops when the file cannot be downloaded', async () => {
    await expect(installEngine(vendor, 'tool', source(goodSum, 'missing.exe'))).rejects.toThrow(
      '404',
    )
  })
})

describe('assertLgplBuild', () => {
  it('accepts an LGPL build and refuses others', () => {
    expect(() =>
      assertLgplBuild('configuration: --enable-version3 --disable-libx264'),
    ).not.toThrow()
    expect(() => assertLgplBuild('configuration: --enable-gpl')).toThrow('--enable-gpl')
    expect(() => assertLgplBuild('configuration: --enable-nonfree')).toThrow('--enable-nonfree')
    expect(() => assertLgplBuild('nothing')).toThrow('build settings')
  })
})

it('records a version, checksum, source and licence for every program', () => {
  for (const engine of Object.values(engines)) {
    expect(engine.url).toMatch(/^https:\/\/github\.com\//)
    expect(engine.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(engine.version && engine.licence && engine.source).toBeTruthy()
  }
})
