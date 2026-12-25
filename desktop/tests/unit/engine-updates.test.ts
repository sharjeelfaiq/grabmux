import { describe, expect, it, vi } from 'vitest'
import { latestRelease, type Fetch } from '@shared/backend/engines/releases'
import { SelfTestError } from '@shared/backend/engines/programs'
import type { Programs } from '@shared/backend/engines/programs'
import { RELEASES, UPDATABLE_ENGINES } from '../../src/main/engines/store'
import { EngineUpdates } from '@shared/backend/engines/updates'

const SUM = 'a'.repeat(64)
const FILES = { 'yt-dlp/yt-dlp': 'yt-dlp.exe', 'denoland/deno': 'deno-x86_64-pc-windows-msvc.zip' }

function release(repo: keyof typeof FILES, tag: string, changes = {}, fileChanges = {}) {
  const name = FILES[repo]
  const url = `https://github.com/${repo}/releases/download/${tag}/${name}`
  const file = { name, size: 5, digest: `sha256:${SUM}`, browser_download_url: url, ...fileChanges }
  return { tag_name: tag, draft: false, prerelease: false, assets: [file], ...changes }
}

/** Answers like GitHub, with one made-up release for each program. */
const github = (ytDlp: unknown, deno: unknown, status = 200): Fetch =>
  vi.fn((url: string) =>
    Promise.resolve(Response.json(url.includes('denoland') ? deno : ytDlp, { status })),
  )
const newestYtDlp = release('yt-dlp/yt-dlp', '2027.01.05')
const sameDeno = release('denoland/deno', 'v2.9.9')

const program = (version: string) => ({ path: 'x', version })
const programs = () =>
  Promise.resolve({ ytDlp: program('2026.12.12'), js: program('2.9.9') } as Programs)

const updatesWith = (fetch: Fetch, install = () => Promise.resolve()) =>
  new EngineUpdates({
    engines: UPDATABLE_ENGINES,
    programs,
    newest: (name) => latestRelease(RELEASES[name], fetch),
    install,
    previousVersions: () => Promise.resolve({ deno: '2.9.8' }),
    usePrevious: () => Promise.reject(new Error('missing')),
  })

describe('EngineUpdates', () => {
  it('installs only what is newer', async () => {
    const install = vi.fn(() => Promise.resolve())
    const updates = updatesWith(github(newestYtDlp, sameDeno), install)
    await updates.install()
    expect(install).not.toHaveBeenCalled()
    await updates.check()
    await Promise.all([updates.install(), updates.install()])
    expect(install).toHaveBeenCalledExactlyOnceWith(
      'yt-dlp',
      expect.objectContaining({ version: '2027.01.05', sha256: SUM }),
    )
  })

  it('tells that a check is running', async () => {
    const updates = updatesWith(github(newestYtDlp, sameDeno))
    const check = updates.check()
    expect((await updates.status()).isChecking).toBe(true)
    expect((await check).isChecking).toBe(false)
  })

  it('says so when an update cannot be installed', async () => {
    const broken = () => Promise.reject(new Error('wrong checksum'))
    const updates = updatesWith(github(newestYtDlp, sameDeno), broken)
    await updates.check()
    expect((await updates.install()).problem).toContain(
      'could not be installed. Grabmux keeps using version 2026.12.12',
    )
  })

  it('says so when an update fails the test, or when going back fails', async () => {
    const failing = () => Promise.reject(new SelfTestError('no'))
    const updates = updatesWith(github(newestYtDlp, sameDeno), failing)
    await updates.check()
    expect((await updates.install()).problem).toContain('did not pass')
    expect((await updates.usePrevious('deno')).problem).toContain('nothing was changed')
  })

  it('finds a newer version and leaves a current one alone', async () => {
    const updates = updatesWith(github(newestYtDlp, sameDeno))
    expect(await updates.status()).toMatchObject({ checkedAt: null, problem: null })
    expect(await updates.check()).toEqual({
      engines: [
        { name: 'yt-dlp', installed: '2026.12.12', update: '2027.01.05', previous: null },
        { name: 'deno', installed: '2.9.9', update: null, previous: '2.9.8' },
      ],
      isChecking: false,
      checkedAt: expect.any(Number) as number,
      problem: null,
    })
  })

  it('never offers an older version', async () => {
    const older = release('yt-dlp/yt-dlp', '2026.09.30')
    const { engines } = await updatesWith(github(older, sameDeno)).check()
    expect(engines[0]?.update).toBeNull()
  })

  it.each<[string, Fetch]>([
    ['offline', () => Promise.reject(new TypeError('fetch failed'))],
    ['rate-limited', github({ message: 'API rate limit exceeded' }, {}, 403)],
    ['answered by something else', () => Promise.resolve(new Response('<html>'))],
  ])('stays calm when %s', async (_name, fetch) => {
    const status = await updatesWith(fetch).check()
    expect(status.problem).toContain('could not check')
    expect(status.checkedAt).toBeNull()
    expect(status.engines.map(({ update }) => update)).toEqual([null, null])
  })

  it.each<[string, Fetch]>([
    ['available', github(newestYtDlp, sameDeno)],
    ['none', github(release('yt-dlp/yt-dlp', '2026.12.12'), sameDeno)],
    ['unknown', () => Promise.reject(new TypeError('fetch failed'))],
  ])('says whether a fix is %s', async (answer, fetch) => {
    expect(await updatesWith(fetch).lookForFix()).toBe(answer)
  })

  it('asks GitHub once when two checks overlap', async () => {
    const fetch = github(newestYtDlp, sameDeno)
    const updates = updatesWith(fetch)
    await Promise.all([updates.check(), updates.check()])
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('latestRelease', () => {
  it('returns the official file with its checksum', async () => {
    expect(
      await latestRelease(RELEASES.deno, github({}, release('denoland/deno', 'v2.10.0'))),
    ).toEqual({
      version: '2.10.0',
      url: 'https://github.com/denoland/deno/releases/download/v2.10.0/deno-x86_64-pc-windows-msvc.zip',
      bytes: 5,
      sha256: SUM,
    })
  })

  it.each([
    ['a test version', release('yt-dlp/yt-dlp', '2027.01.05', { prerelease: true })],
    ['an unsafe version name', release('yt-dlp/yt-dlp', '..\\..\\evil')],
    ['no Windows file', release('yt-dlp/yt-dlp', '2027.01.05', { assets: [] })],
    ['no checksum', release('yt-dlp/yt-dlp', '2027.01.05', {}, { digest: null })],
    [
      'another address',
      release(
        'yt-dlp/yt-dlp',
        '2027.01.05',
        {},
        { browser_download_url: 'https://evil.example/x' },
      ),
    ],
  ])('refuses %s', async (_name, answer) => {
    await expect(latestRelease(RELEASES['yt-dlp'], github(answer, {}))).rejects.toThrow()
  })
})
