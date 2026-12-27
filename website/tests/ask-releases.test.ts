import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { askForReleases } from '../scripts/ask-releases'
import { readReleases } from '../src/lib/releases'

const saved = JSON.parse(
  readFileSync(path.join(import.meta.dirname, 'saved-releases.json'), 'utf8'),
) as { latest: object; all: object[] }
const online = { ...readReleases(saved), downloads: 7, countedOn: '2026-12-20' }
const refused = () => new Response('too many questions', { status: 403 })

let onWebsite: () => Response
let onGitHub: (address: string) => Response
const asked: string[] = []
const run = () =>
  askForReleases('2026-12-27', {
    ask: async (address) => {
      asked.push(new URL(address).hostname)
      const answer = address.startsWith('https://grabmux.app/') ? onWebsite() : onGitHub(address)
      return Promise.resolve(answer)
    },
    wait: () => Promise.resolve(),
  })
const answer = (address: string) =>
  Response.json(address.endsWith('/latest') ? saved.latest : saved.all)

beforeEach(() => {
  asked.length = 0
  onGitHub = answer
  onWebsite = () => Response.json(online)
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => vi.restoreAllMocks())

test('takes the versions from GitHub, and does not ask the website', async () => {
  expect(await run()).toEqual({ ...readReleases(saved), countedOn: '2026-12-27' })
  expect(asked).toEqual(['api.github.com', 'api.github.com'])
})

test('waits for GitHub when it refuses only at first', async () => {
  let refusals = 3
  onGitHub = (address) => (refusals-- > 0 ? refused() : answer(address))
  expect(await run()).toMatchObject({ countedOn: '2026-12-27' })
  expect(asked).not.toContain('grabmux.app')
})

test.each([
  ['refuses', refused],
  ['has a fault', () => new Response('', { status: 502 })],
  [
    'cannot be reached',
    () => {
      throw new Error('no connection')
    },
  ],
])('takes the versions of the website when GitHub %s, with their own date', async (_, fails) => {
  onGitHub = fails
  expect(await run()).toEqual(online)
  expect(console.warn).toHaveBeenCalledOnce()
})

test('also when GitHub refuses only the second question', async () => {
  onGitHub = (address) => (address.endsWith('/latest') ? answer(address) : refused())
  expect(await run()).toEqual(online)
})

test.each([
  ['does not answer', () => new Response('', { status: 404 })],
  ['has another page there', () => new Response('<!doctype html>')],
  [
    'leads to files of somebody else',
    () =>
      Response.json({
        ...online,
        newest: { ...online.newest, url: 'https://example.com/Grabmux.exe' },
      }),
  ],
  [
    'says no checksum',
    () => Response.json({ ...online, newest: { ...online.newest, sha256: '' } }),
  ],
])('stops when GitHub refuses and the website %s', async (_, fails) => {
  onGitHub = refused
  onWebsite = fails
  await expect(run()).rejects.toThrow(/GitHub did not answer .*latest: status 403/)
})

test('stops at a wrong answer, and does not hide it with older versions', async () => {
  onGitHub = (address) =>
    address.endsWith('/latest') ? Response.json({ ...saved.latest, assets: [] }) : answer(address)
  await expect(run()).rejects.toThrow('has no Grabmux-Setup')
  onGitHub = () => new Response('', { status: 404 })
  await expect(run()).rejects.toThrow('status 404')
  expect(asked).not.toContain('grabmux.app')
})
