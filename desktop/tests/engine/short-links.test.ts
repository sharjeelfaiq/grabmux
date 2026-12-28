import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { keepPlayers } from '@shared/backend/engines/additions/keep-player'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import { readersFor } from '@shared/backend/video/readers'
import { commonArgs, isMessage } from '@shared/backend/engines/yt-dlp'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import {
  badLink,
  BAD_LINKS,
  FORWARDS,
  GOOD_LINKS,
  LONG_LINK,
  pretendInternet,
  sayAll,
  type PretendInternet,
} from '../../../shared/tests/pretend-internet'
import { serveLocalVideo, type LocalVideo } from './local-video'

// The real yt-dlp.exe. A proxy on this PC plays the internet, so no site is contacted.
let root: string
let local: LocalVideo
let internet: PretendInternet

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-short-'))
  local = await serveLocalVideo(join(root, 'server'))
  const keep = await keepPlayers({ cache: join(root, 'cache'), plugins: join(root, 'plugins') })
  local.programs.ytDlp.keep = keep
  internet = await pretendInternet(keep!.plugins, FORWARDS)
}, 60_000)
beforeEach(() => {
  internet.asked.length = 0
  internet.atHome.length = 0
})
afterAll(() => {
  internet.close()
  local.server.closeAllConnections()
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
})

async function read(link: string, way = internet.proxy, env?: Record<string, string>) {
  const check = checkVideoLink(link)
  if (!check.ok) throw new Error(check.message)
  const { id, url } = check
  // Without the made-up video, so that yt-dlp has to ask.
  const { keep, path, version } = local.programs.ytDlp
  const programs = { ...local.programs, ytDlp: { keep, path, version } }
  const args = [...commonArgs(programs, id, keep), ...readersFor(id, url), ...way]
  const said = await sayAll(path, [...args, '--dump-single-json', '--', url], env)
  const messages = said.split(/\r?\n/).filter(isMessage).join('\n')
  return { said, kind: classifyFailure(messages) }
}

it.each(GOOD_LINKS)('follows a short link to its video: %s', async (link, ...steps) => {
  const { said } = await read(link)
  const last = new URL(steps.at(-1)!, link).href.replace(/^http:/, 'https:')
  expect(said.split(/\r?\n/)).toContain(`[grabmux:short] It leads to ${last}`)
  expect(internet.asked[0]).toBe(link)
})

it.each(Object.keys(BAD_LINKS))('never leaves the site of a short link: %s', async (name) => {
  const { kind, said } = await read(badLink(name))
  expect([kind, said.includes('Traceback')]).toEqual(['elsewhere', false])
  expect(new Set(internet.asked)).toEqual(new Set([badLink(name)]))
  expect(internet.atHome).toEqual([])
})

it('ends after five steps', async () => {
  expect((await read(LONG_LINK)).kind).toBe('elsewhere')
  expect(internet.asked).toHaveLength(5)
})

it('asks no name that has a number at home', async () => {
  const { kind } = await read('https://lnkd.in/good1', ['--proxy', ''], {
    PRETEND_NUMBER: `${internet.port}`,
  })
  expect(kind).toBe('home-address')
  expect(internet.asked).toEqual([])
})
