import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { hidePrivateText } from '@shared/backend/common/private-text'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { downloadSettings } from '@shared/backend/video/download-settings'
import { downloadVideo } from '@shared/backend/downloads/download-video'
import { readDetails } from '@shared/backend/video/read-details'
import { commonArgs, isMessage } from '@shared/backend/engines/yt-dlp'
import { serveLocalVideo, type LocalVideo } from './local-video'

// The real yt-dlp with pages that try to reach something at home. A proxy on this PC plays the
// internet, so no site is contacted. The server of the clips plays a device at home.
const NAME = 'other:films.example/kites/red'

let root: string
let local: LocalVideo
let internet: Server
let proxy: string
/** Where the device at home is. */
let home: string
const asked: string[] = []
/** An address as such sites make them: with a key and with the internet address of the user. */
const SECRET = 'k3y9/h264.mp4?ip=203.0.113.7&token=k3y9'

const page = (address: string) =>
  `<html><title>Red kites</title><video src="${address}"></video></html>`
const portOf = (server: Server) => (server.address() as AddressInfo).port

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-untested-'))
  local = await serveLocalVideo(join(root, 'server'), (info) => {
    const formats = info['formats'] as { url: string }[]
    for (const format of formats) {
      format.url = `http://films.example${new URL(format.url).pathname}`
    }
    Object.assign(info, { extractor: 'generic', extractor_key: 'Generic' })
    info['webpage_url'] = 'http://films.example/kites/red'
  })
  home = `http://127.0.0.1:${portOf(local.server)}/h264.mp4`
  internet = createServer((question, answer) => {
    const { hostname, pathname, href } = new URL(question.url!)
    asked.push(href)
    const forwards: Record<string, string> = {
      '/to-home': home,
      '/to-router': 'http://router.lan/admin',
      '/to-number': 'http://192.168.1.1/admin',
    }
    const forward = forwards[pathname]
    if (forward) return answer.writeHead(302, { location: forward }).end()
    if (pathname === '/shows-home') return answer.end(page(home))
    if (pathname.endsWith('/k3y9-page')) return answer.end(page(`http://films.example/${SECRET}`))
    if (pathname === '/good') return answer.end(page('http://films.example/h264.mp4'))
    if (hostname !== 'films.example') return answer.writeHead(502).end()
    const { method, headers } = question
    const to = `http://127.0.0.1:${portOf(local.server)}${pathname}`
    request(to, { method, headers, agent: false }, (found) => {
      answer.writeHead(found.statusCode ?? 502, found.headers)
      found.pipe(answer)
    }).end()
  })
  await new Promise<void>((done) => internet.listen(0, '127.0.0.1', done))
  proxy = `http://127.0.0.1:${portOf(internet)}`
  const folders = { cache: join(root, 'cache'), plugins: join(root, 'plugins') }
  local.programs.ytDlp.keep = await keepPlayers(folders)
}, 60_000)
beforeEach(() => {
  asked.length = 0
  local.requests.length = 0
})
afterAll(() => {
  for (const server of [internet, local.server]) {
    server.closeAllConnections()
    server.close()
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

/** Opens a page with the arguments that Grabmux uses. Its own links always begin with https. */
async function open(link: string, more: string[] = ['--proxy', proxy]) {
  const { keep, path, version } = local.programs.ytDlp
  // Without the made-up video, so that yt-dlp has to read the page.
  const programs = { ...local.programs, ytDlp: { keep, path, version } }
  const args = [...commonArgs(programs, NAME), ...more, '--dump-single-json', '--', link]
  const program = spawn(path, args)
  let said = ''
  let json = ''
  program.stderr.on('data', (text) => (said += text))
  program.stdout.on('data', (text) => (json += text))
  const code = await new Promise((done) => program.on('close', done))
  return { code, debug: said, said: said.split(/\r?\n/).filter(isMessage).join('\n'), json }
}

it('reads a public page through the proxy of the user, although that one is at home', async () => {
  const { code, json } = await open('http://films.example/good')
  expect(code).toBe(0)
  expect(json).toContain('http://films.example/h264.mp4')
})

it.each(['to-home', 'to-router', 'to-number', 'shows-home'])(
  'opens no address at home when a page leads to one: %s',
  async (path) => {
    const { code, said } = await open(`http://films.example/${path}`)
    // Finding the address in a page is no harm. Asking there is.
    if (path !== 'shows-home') {
      expect(code).not.toBe(0)
      expect(classifyFailure(said)).toBe('home-address')
    }
    expect(asked.every((address) => address.startsWith('http://films.example/'))).toBe(true)
    expect(local.requests).toEqual([])
  },
)

it('opens none without a proxy either, by number and by name', async () => {
  const port = portOf(local.server)
  const tried = [`http://127.0.0.1:${port}/a`, `http://localhost:${port}/a`]
  const all = await Promise.all(tried.map((link) => open(link, [])))
  expect(all.map(({ said }) => classifyFailure(said))).toEqual(['home-address', 'home-address'])
  expect(local.requests).toEqual([])
})

it('never pretends to be in another country', async () => {
  // yt-dlp does this for such a site before its first request. Nobody answers for the site here.
  const link = 'https://www.hse.de/dpl/c/tv-shows/505350'
  const [usual, ours] = await Promise.all([
    open(link, ['--proxy', proxy, '--xff', 'default']),
    open(link),
  ])
  expect(usual.debug).toContain('Using fake IP')
  expect(ours.debug).not.toContain('Using fake IP')
})

it('has nothing left that asks in the form of another browser', async () => {
  const link = `http://127.0.0.1:${portOf(local.server)}/a`
  await open(link, ['--extractor-args', 'generic:impersonate'])
  await open('http://films.example/to-home', [
    ...['--proxy', proxy],
    ...['--extractor-args', 'generic:impersonate'],
  ])
  expect(local.requests).toEqual([])
  expect(asked).not.toContain(home)
})

const guarded = (): LocalVideo['programs'] => ({
  ...local.programs,
  ytDlp: {
    ...local.programs.ytDlp,
    leadingArgs: ['--proxy', proxy, ...local.programs.ytDlp.leadingArgs!],
  },
})

it('saves a video, and refuses its streams when they are at home', async () => {
  const programs = guarded()
  const read = await readDetails(programs, 'https://films.example/kites/red').result
  if (read.status !== 'ok') throw new Error(JSON.stringify(read))
  expect(read.details).toMatchObject({ id: NAME, title: 'Local: clip' })
  const save = (folder: string, infoJson: string) => {
    const saveFolder = join(root, folder)
    mkdirSync(saveFolder)
    const settings = downloadSettings({ kind: 'best' }, [180])
    const request = { programs, infoJson, video: read.details, saveFolder, settings }
    return downloadVideo(request).result
  }
  expect(await save('good', read.infoJson)).toMatchObject({ status: 'saved' })
  expect(readdirSync(join(root, 'good'))).toEqual(['Local clip [red].mkv'])
  const before = local.requests.length

  const bad = read.infoJson.replaceAll('http://films.example/', new URL('/', home).href)
  const result = await save('bad', bad)
  expect('output' in result && classifyFailure(result.output)).toBe('home-address')
  expect(local.requests).toHaveLength(before)
})

it('contacts nobody when the guard is missing', async () => {
  const { keep, ...ytDlp } = local.programs.ytDlp
  expect(keep).toBeDefined()
  const programs = { ...local.programs, ytDlp: { ...ytDlp, leadingArgs: ['--proxy', proxy] } }
  const read = await readDetails(programs, 'https://films.example/kites/red').result
  expect(read.status === 'failed' && classifyFailure(read.output)).toBe('engine')
  expect(asked).toEqual([])
})

it('leaves no key, cookie or internet address in a log, and still says what happened', async () => {
  const more = ['--proxy', proxy, '--add-headers', 'Cookie:SID=k3y9']
  const [good, bad] = await Promise.all(
    ['k3y9-page', 'k3y9-gone'].map((name) =>
      open(`http://films.example/k3y9/${name}?ip=203.0.113.7&key=k3y9`, more),
    ),
  )
  const [read, failed] = [good!, bad!].map(({ debug, json }) => {
    const lines = `${debug}\n${json}`.split(/\r?\n/)
    return { raw: lines.join(), log: lines.map((line) => hidePrivateText(line)).join('\n') }
  })
  for (const { raw, log } of [read!, failed!]) {
    expect(raw).toMatch(/k3y9[^]*203\.0\.113\.7|203\.0\.113\.7[^]*k3y9/)
    expect(log).not.toMatch(/k3y9|203\.0\.113/)
    expect(log).toContain('films.example')
    expect(log).toContain('[debug] yt-dlp version')
  }
  expect(failed!.log).toContain('HTTP Error 404')
})
