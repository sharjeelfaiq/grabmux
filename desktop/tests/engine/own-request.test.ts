import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Proxy } from '@shared/facts/internet/proxy'
import { createOwnFetch } from '../../src/main/connection/own-request'
import { ProxyError } from '../../src/main/connection/tunnel'
import { httpProxy, socksProxy, type LocalProxy } from './local-proxy'

// How the app itself goes through a proxy, for updates and pictures.
let site: Server
let base: string
let place: string
let office: LocalProxy
let socks: LocalProxy
beforeAll(async () => {
  site = createServer(({ url, headers }, answer) => {
    if (url === '/moved') return answer.writeHead(302, { Location: '/page?a=1' }).end()
    if (url === '/empty') return answer.writeHead(204).end()
    if (url === '/loop') return answer.writeHead(302, { Location: '/loop' }).end()
    if (url === '/quiet') return undefined
    return answer.end(`${url} ${headers['user-agent']}`)
  })
  await new Promise<void>((done) => site.listen(0, '127.0.0.1', done))
  place = `127.0.0.1:${(site.address() as AddressInfo).port}`
  base = `http://${place}`
  office = await httpProxy('eva:p@ss:word')
  socks = await socksProxy('eva:p@ss:word')
})
afterAll(() => {
  site.closeAllConnections()
  site.close()
  office.close()
  socks.close()
})

const own = (kind: Proxy['kind'], { port }: { port: number }, password = 'p@ss:word') =>
  createOwnFetch(() => ({
    proxy: { kind, host: '127.0.0.1', port, user: 'eva', password },
    onlyIPv4: false,
  }))
const init = { headers: { 'User-Agent': 'Grabmux' } }
const reasonOf = (asking: Promise<Response>) =>
  asking.then(
    () => 'no error',
    (error: unknown) => (error instanceof ProxyError ? error.reason : (error as Error).message),
  )

describe.each([
  ['an HTTP proxy', 'http', () => office],
  ['a SOCKS5 proxy', 'socks5', () => socks],
] as const)('through %s', (_name, kind, proxy) => {
  it('reads pages, follows redirects and knows empty answers', async () => {
    const fetch = own(kind, proxy())
    const page = await fetch(`${base}/page`, init)
    expect([page.status, await page.text()]).toEqual([200, '/page Grabmux'])
    expect(await (await fetch(`${base}/moved`, init)).text()).toBe('/page?a=1 Grabmux')
    expect((await fetch(`${base}/empty`)).status).toBe(204)
    expect(proxy().asked).toEqual([place, place, place, place])
  })

  it('says that the name or password is wrong', async () => {
    expect(await reasonOf(own(kind, proxy(), 'wrong')(base))).toBe('proxy-login')
  })

  it('says that the proxy cannot reach the site, or that it is not there', async () => {
    expect(await reasonOf(own(kind, proxy())('http://127.0.0.1:1/'))).toBe('no-proxy')
    expect(await reasonOf(own(kind, { port: 1 })(base))).toBe('no-proxy')
  })
})

describe('without a proxy', () => {
  const fetch = createOwnFetch(() => ({ proxy: null, onlyIPv4: true }))

  it('uses only IPv4', async () => {
    expect((await fetch(`${base.replace('127.0.0.1', 'localhost')}/page`)).status).toBe(200)
    expect(await reasonOf(fetch('http://[::1]:1/'))).not.toBe('no error')
  })

  it('stops when it is told to, and does not run in circles', async () => {
    const signal = AbortSignal.timeout(300)
    expect(await reasonOf(fetch(`${base}/quiet`, { signal }))).toMatch(/abort/i)
    expect(await reasonOf(fetch(`${base}/loop`))).toBe('Too many redirects')
  })
})
