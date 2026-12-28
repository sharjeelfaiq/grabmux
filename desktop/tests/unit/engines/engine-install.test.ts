import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { type Programs } from '@shared/backend/engines/programs'
import { EngineStore } from '../../../src/main/engines/store'

const hashOf = (content: Buffer | string) => createHash('sha256').update(content).digest('hex')

const passes = () => Promise.resolve()

let root: string
let data: string
let store: EngineStore
let server: Server
/** What the made-up release server sends. */
let served: Buffer
let cutOff = false

function bundle(name: string, version: string, files: string[]) {
  const dir = join(root, 'bundled', name)
  mkdirSync(dir, { recursive: true })
  for (const file of files) writeFileSync(join(dir, file), 'old')
  const sums = Object.fromEntries(files.map((file) => [file, hashOf('old')]))
  writeFileSync(join(dir, 'installed.json'), JSON.stringify({ version, files: sums }))
}

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-install-'))
  data = join(root, 'data')
  bundle('yt-dlp', '2026.12.12', ['yt-dlp.exe'])
  bundle('deno', '2.9.9', ['deno.exe'])
  bundle('ffmpeg', 'n9.1', ['ffmpeg.exe', 'ffprobe.exe'])
  store = new EngineStore({ bundled: join(root, 'bundled'), data })
  await store.prepare()
  served = Buffer.from('new program')
  cutOff = false
  server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Length': served.length })
    if (!cutOff) return response.end(served)
    response.write(served.subarray(0, 4), () => response.destroy())
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
})
afterEach(() => {
  server.closeAllConnections()
  server.close()
  rmSync(root, { recursive: true, force: true })
})

function release(version: string, file: string, sha256 = hashOf(served)) {
  const { port } = server.address() as AddressInfo
  return { version, url: `http://127.0.0.1:${port}/${file}`, bytes: served.length, sha256 }
}
const versions = (name: string) => readdirSync(join(data, name))

it('puts a good update beside the old version and uses it next time', async () => {
  const before = await store.prepare()
  await store.install('yt-dlp', release('2027.01.05', 'yt-dlp.exe'), fetch, passes)
  const after = await store.prepare()
  expect(after.ytDlp.version).toBe('2027.01.05')
  expect(readFileSync(after.ytDlp.path, 'utf8')).toBe('new program')
  // A download that is still running keeps its own copy.
  expect(readFileSync(before.ytDlp.path, 'utf8')).toBe('old')
  expect(versions('yt-dlp')).toEqual(['2026.12.12', '2027.01.05'])
  expect(after.js.version).toBe('2.9.9')
})

it('takes the program out of a zip file', async () => {
  writeFileSync(join(root, 'deno.exe'), 'new deno')
  const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
  execFileSync(tar, ['-a', '-cf', join(root, 'deno.zip'), '-C', root, 'deno.exe'])
  served = readFileSync(join(root, 'deno.zip'))
  await store.install('deno', release('2.10.0', 'deno.zip'), fetch, passes)
  const { js: deno } = await store.prepare()
  expect(readFileSync(deno.path, 'utf8')).toBe('new deno')
  expect(readdirSync(join(data, 'deno', '2.10.0')).sort()).toEqual(['deno.exe', 'installed.json'])
})

it.each([
  ['a wrong checksum', () => release('2027.01.05', 'yt-dlp.exe', hashOf('something else'))],
  ['too much data', () => ({ ...release('2027.01.05', 'yt-dlp.exe'), bytes: 3 })],
  [
    'an interrupted download',
    () => {
      cutOff = true
      return release('2027.01.05', 'yt-dlp.exe')
    },
  ],
])('keeps the old version after %s', async (_name, broken) => {
  await expect(store.install('yt-dlp', broken(), fetch, passes)).rejects.toThrow()
  expect((await store.prepare()).ytDlp.version).toBe('2026.12.12')
  expect(versions('yt-dlp')).toEqual(['2026.12.12'])
})

it('goes back when the new version fails its test', async () => {
  const test = vi.fn((programs: Programs) => {
    // The new program is tested together with the ones already in use.
    expect(programs.ytDlp.version).toBe('2027.01.05')
    expect(programs.js.version).toBe('2.9.9')
    return Promise.reject(new Error('broken'))
  })
  const broken = release('2027.01.05', 'yt-dlp.exe')
  await expect(store.install('yt-dlp', broken, fetch, test)).rejects.toThrow('broken')
  expect(test).toHaveBeenCalledOnce()
  expect((await store.prepare()).ytDlp.version).toBe('2026.12.12')
  expect(versions('yt-dlp')).toEqual(['2026.12.12'])
  expect(await store.previousVersions()).toEqual({})
})

it('keeps the last working version and can return to it', async () => {
  for (const version of ['2027.01.05', '2027.02.01']) {
    await store.install('yt-dlp', release(version, 'yt-dlp.exe'), fetch, passes)
  }
  expect(await store.previousVersions()).toEqual({ 'yt-dlp': '2027.01.05' })

  // The next start removes what is no longer needed, but never the last working one.
  store = new EngineStore({ bundled: join(root, 'bundled'), data })
  await store.prepare()
  expect(versions('yt-dlp')).toEqual(['2027.01.05', '2027.02.01'])

  await store.usePrevious('yt-dlp')
  expect((await store.prepare()).ytDlp.version).toBe('2027.01.05')
  expect(await store.previousVersions()).toEqual({ 'yt-dlp': '2027.02.01' })
  await expect(store.usePrevious('deno')).rejects.toThrow('no earlier')
})
