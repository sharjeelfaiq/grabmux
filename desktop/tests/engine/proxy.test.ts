import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DownloadEvent } from '@shared/api'
import { Backend } from '@shared/backend/backend'
import { SettingsStore } from '@shared/backend/database/settings'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { OwnConnection } from '@shared/backend/internet/own-connection'
import { openDatabase } from '../../src/main/database/open-database'
import { testOptions } from './backend-options'
import { httpProxy, socksProxy, type LocalProxy } from './local-proxy'
import { makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

// The real programs behind a proxy with a name and a password.
const SECONDS = 12
const PASSWORD = 'p@ss:w/rd'
const LOGIN = `eva:${PASSWORD}`

let root: string
let local: LocalVideo
let site: string
let office: LocalProxy
let socks: LocalProxy
/** What came to the site and not through a proxy. */
const around: string[] = []
beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-proxy-'))
  const server = join(root, 'server')
  local = await serveLocalVideo(server, (info) => {
    const picture = `testsrc2=size=320x180:rate=25:duration=${SECONDS}`
    const sound = `sine=frequency=440:duration=${SECONDS}`
    makeMedia(join(server, 'h264.mp4'), ['-f', 'lavfi', '-i', picture, '-c:v', 'libopenh264'])
    makeMedia(join(server, 'aac.m4a'), ['-f', 'lavfi', '-i', sound, '-c:a', 'aac'])
    info['duration'] = SECONDS
  })
  site = `127.0.0.1:${(local.server.address() as AddressInfo).port}`
  const plugin = { cache: join(root, 'cache'), plugins: join(root, 'plugins') }
  local.programs.ytDlp.keep = await keepPlayers(plugin)
  office = await httpProxy(LOGIN)
  socks = await socksProxy(LOGIN)
  local.server.on('request', ({ url = '', socket }: IncomingMessage) => {
    const port = socket.remotePort!
    if (!office.ports.has(port) && !socks.ports.has(port)) around.push(url)
  })
}, 60_000)
afterAll(() => {
  for (const one of [office, socks]) one.close()
  local.server.closeAllConnections()
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

async function open(name: string, address: string, password = PASSWORD) {
  const saveFolder = join(root, name)
  mkdirSync(saveFolder)
  const settings = new SettingsStore(openDatabase(':memory:'), saveFolder)
  const connection = new OwnConnection(
    settings,
    {
      use: () => undefined,
      systemProxy: () => Promise.resolve(null),
      reach: () => Promise.resolve('yes'),
    },
    { write: (file, text) => writeFile(file, text), read: (file) => readFile(file, 'utf8') },
    join(root, `${name}.bin`),
  )
  expect((await connection.save({ address, user: 'eva', password })).problem).toBeNull()
  const events: DownloadEvent[] = []
  const logFolder = join(root, `logs-${name}`)
  const backend = new Backend({
    ...testOptions,
    programs: () => connection.programs(() => Promise.resolve(local.programs)),
    ...{ settings, connection, logFolder },
    retrySleep: '0.1',
    send: (event) => events.push(event),
  })
  const read = await backend['video:details']({ text: 'https://youtu.be/localvid_01' })
  if (read.status !== 'ok') throw new Error(JSON.stringify(read))
  return {
    save: async (part?: { start: number; end: number }) => {
      const quality = { kind: 'compatible' as const, ...(part && { part }) }
      const reply = await backend['download:start']({ videoId: 'localvid_01', quality })
      if (!reply.ok) throw new Error(JSON.stringify(reply))
      return vi.waitFor(
        () => {
          const last = events.findLast(({ type }) => type !== 'progress')
          if (!last) throw new Error('It still runs')
          return last
        },
        { timeout: 90_000, interval: 50 },
      )
    },
    files: () => readdirSync(saveFolder),
    log: () => {
      const texts = readdirSync(logFolder).map((file) =>
        readFileSync(join(logFolder, file), 'utf8'),
      )
      return texts.join('\n')
    },
  }
}
const hidden = (log: string) => {
  expect(log).not.toContain(PASSWORD)
  expect(log).not.toContain(encodeURIComponent(PASSWORD))
  expect(log).not.toContain('eva')
}

describe.concurrent('a proxy', () => {
  it.each([
    ['http', () => office],
    ['socks5', () => socks],
  ] as const)('of the kind %s is used, and its login is in no log', async (kind, proxy) => {
    const { save, files, log } = await open(`whole-${kind}`, `${kind}://127.0.0.1:${proxy().port}`)
    const before = proxy().asked.length
    expect(await save()).toMatchObject({ type: 'finished' })
    expect(files()).toHaveLength(1)
    expect(proxy().asked.slice(before)).toEqual(expect.arrayContaining([site]))
    expect(log()).toContain('...@127.0.0.1')
    hidden(log())
  })

  it('is used by FFmpeg for a part', async () => {
    const { save, log } = await open('part-http', `127.0.0.1:${office.port}`)
    expect(await save({ start: 3, end: 6 })).toMatchObject({ type: 'finished' })
    expect(log()).toContain('@part')
    expect(around).toEqual([])
    hidden(log())
  })

  it('that FFmpeg does not know ends a part, and nothing goes around it', async () => {
    const { save, files } = await open('part-socks', `socks5://127.0.0.1:${socks.port}`)
    expect(await save({ start: 3, end: 6 })).toMatchObject({
      type: 'failed',
      failure: { kind: 'proxy-kind' },
    })
    expect(files().filter((name) => name.endsWith('.mp4'))).toEqual([])
    expect(around).toEqual([])
  })

  it.each([
    ['http', (): number => office.port, 'wrong'],
    ['socks5', (): number => socks.port, 'wrong'],
    ['http', (): number => 1, PASSWORD],
    ['socks5', (): number => 1, PASSWORD],
  ] as const)('is named as the reason: %s', async (kind, port, password) => {
    const name = `bad-${kind}-${port()}`
    const { save, log } = await open(name, `${kind}://127.0.0.1:${port()}`, password)
    const ended = await save()
    const errors = log().match(/^ERROR.*$/gm)
    expect([ended, errors]).toMatchObject([{ type: 'failed', failure: { kind: 'proxy' } }, {}])
  })
})
