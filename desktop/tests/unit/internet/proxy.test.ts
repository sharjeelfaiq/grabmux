import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsStore } from '@shared/backend/database/settings'
import type { Programs } from '@shared/backend/engines/programs'
import { hidePrivateText } from '@shared/backend/common/private-text'
import { OwnConnection, type Reached, type Way } from '@shared/backend/internet/own-connection'
import { addressOf, proxyUrl, readProxy } from '@shared/facts/internet/proxy'
import { openDatabase } from '../../../src/main/database/open-database'

describe('the address of a proxy', () => {
  it.each([
    ['proxy.example.com:8080', 'http://proxy.example.com:8080'],
    [' HTTP://10.0.0.1:3128/ ', 'http://10.0.0.1:3128'],
    ['https://proxy.example.com:443', 'https://proxy.example.com:443'],
    ['socks5h://[::1]:1080', 'socks5://[::1]:1080'],
    ['http://eva:p%40ss@office:80', 'http://office:80'],
  ])('reads %s', (typed, address) => {
    expect(addressOf(readProxy(typed)!)).toBe(address)
  })

  it.each([
    ...['', 'proxy.example.com', 'proxy.example.com:0', 'proxy.example.com:70000', 'a b:80'],
    ...['ftp://proxy:21', 'http://proxy:80/path', '-x:80', 'proxy:80 --exec', 'http://:80'],
  ])('refuses "%s"', (typed) => {
    expect(readProxy(typed)).toBeUndefined()
  })

  it('has its login in it for programs, which no log keeps', () => {
    const proxy = { ...readProxy('socks5://office:1080')!, user: 'eva', password: 'a@b:c/d "e"' }
    const url = proxyUrl(proxy)
    expect(url).toBe('socks5h://eva:a%40b%3Ac%2Fd%20%22e%22@office:1080')
    const line = `[debug] Proxy map: {'all': '${url}'} for https://www.tiktok.com/@name/video/7300000000000000001`
    expect(hidePrivateText(line)).toBe(
      "[debug] Proxy map: {'all': 'socks5h://...@office:1080'} for https://www.tiktok.com/@/video/7300000000000000001",
    )
  })
})

let folder: string
let file: string
let settings: SettingsStore
let used: Way[]
let system: string | null
let answers: Record<string, Reached>
let connection: OwnConnection
/** Not a cipher, but the test sees whether something went through it. */
const swapped = (text: string) => Buffer.from(text).toString('base64')
const start = () =>
  new OwnConnection(
    settings,
    {
      use: (way) => void used.push(way),
      systemProxy: () => Promise.resolve(system),
      reach: (address) => Promise.resolve(answers[new URL(address).host] ?? 'yes'),
    },
    {
      write: (path, text) => writeFile(path, swapped(text)),
      read: async (path) => Buffer.from(await readFile(path, 'utf8'), 'base64').toString(),
    },
    file,
  )
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-proxy-'))
  file = join(folder, 'proxy.bin')
  settings = new SettingsStore(openDatabase(':memory:'), folder)
  used = []
  system = null
  answers = {}
  connection = start()
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const programs = { ytDlp: { path: 'yt-dlp.exe', version: '1' } } as Programs
const forYtDlp = async () =>
  (await connection.programs(() => Promise.resolve(programs))).ytDlp.connection!
const typed = { address: 'http://office:3128', user: 'eva', password: 'secret' }

describe('the connection', () => {
  it('is the one of the system at first', async () => {
    expect(await forYtDlp()).toEqual({ args: [], env: {} })
    system = 'http://10.0.0.1:80'
    expect((await forYtDlp()).env).toMatchObject({
      https_proxy: system,
      HTTPS_PROXY: system,
      all_proxy: system,
    })
    expect(used).toEqual([{ proxy: 'system', onlyIPv4: false }])
  })

  it('goes directly and with IPv4 only when the user wants that', async () => {
    system = 'http://10.0.0.1:80'
    settings.set({ proxy: 'none', onlyIPv4: true })
    await connection.apply()
    const { args, env } = await forYtDlp()
    expect(args).toEqual(['--force-ipv4', '--proxy', ''])
    // Also not the one of a variable of Windows.
    expect(env['HTTP_PROXY']).toBe('')
    expect(used).toEqual([{ proxy: null, onlyIPv4: true }])
  })

  it('keeps an own proxy encrypted, and tells the page only that there is a password', async () => {
    const proxy = { address: 'http://office:3128', user: 'eva', hasPassword: true }
    expect(await connection.save(typed)).toEqual({ proxy, problem: null })
    expect(settings.get().proxy).toBe('own')
    expect(readFileSync(file, 'utf8')).not.toMatch(/secret|office/)
    const { args, env } = await forYtDlp()
    expect(args).toEqual([])
    expect(env['all_proxy']).toBe('http://eva:secret@office:3128')

    // Also after a restart.
    connection = start()
    expect(await connection.get()).toEqual({ proxy, problem: null })
    expect((await forYtDlp()).env['https_proxy']).toBe('http://eva:secret@office:3128')
  })

  it('sends a saved password to no other proxy', async () => {
    await connection.save(typed)
    await connection.save({ ...typed, address: 'office:8080', password: null })
    expect((await forYtDlp()).env['all_proxy']).toBe('http://eva:secret@office:8080')
    const other = await connection.save({ ...typed, address: 'other:3128', password: null })
    expect(other.proxy).toMatchObject({ address: 'http://other:3128', hasPassword: false })
  })

  it('says what is wrong with an address, and keeps the one before', async () => {
    await connection.save(typed)
    const reply = await connection.save({ ...typed, address: 'office' })
    expect(reply.problem).toContain('proxy.example.com:8080')
    expect(reply.proxy?.address).toBe('http://office:3128')
  })

  it('forgets it, and goes back to the system when it cannot be read', async () => {
    await connection.save(typed)
    writeFileSync(file, 'damaged')
    connection = start()
    await connection.apply()
    expect(settings.get().proxy).toBe('system')

    await connection.save(typed)
    expect(await connection.delete()).toEqual({ proxy: null, problem: null })
    expect(settings.get().proxy).toBe('system')
    await vi.waitFor(() => expect(used.at(-1)).toEqual({ proxy: 'system', onlyIPv4: false }))
    expect(await connection.get()).toEqual({ proxy: null, problem: null })
  })

  it.each([
    [{}, true, 'It works.'],
    [{ 'www.youtube.com': 'no' }, false, 'No answer from YouTube.'],
    [{ 'www.youtube.com': 'no', 'github.com': 'no' }, false, 'No answer from YouTube and GitHub.'],
    [{ 'github.com': 'no-proxy' }, false, /^The proxy does not answer, or refuses/],
    [{ 'github.com': 'proxy-login' }, false, /name and password/],
  ] as const)('can be tested: %j', async (given, isOk, text) => {
    answers = given
    const result = await connection.test()
    expect(result.isOk).toBe(isOk)
    expect(result.text).toMatch(text)
  })
})
