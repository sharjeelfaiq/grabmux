import { describe, expect, it, vi } from 'vitest'
import { latestRelease, type Fetch } from '@shared/backend/engines/releases'
import { SelfTestError } from '@shared/backend/engines/programs'
import type { Programs } from '@shared/backend/engines/programs'
import { RELEASES, sourceOf, UPDATABLE_ENGINES } from '../../../src/main/engines/store'
import { EngineUpdates } from '@shared/backend/engines/updates'

const SUM = 'a'.repeat(64)
const FILES = {
  'yt-dlp/yt-dlp': 'yt-dlp.exe',
  'yt-dlp/yt-dlp-nightly-builds': 'yt-dlp.exe',
  'denoland/deno': 'deno-x86_64-pc-windows-msvc.zip',
}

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
    useStable: () => Promise.reject(new Error('not used')),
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
      channel: 'stable',
      isChecking: false,
      checkedAt: expect.any(Number) as number,
      bytes: expect.any(Number) as number,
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

describe('previews of yt-dlp', () => {
  const PREVIEW = '2026.12.22.232701'
  const preview = release('yt-dlp/yt-dlp-nightly-builds', PREVIEW)

  /** A PC with one stable version, and GitHub with one answer for each kind of version. */
  function setUp(answers: { stable?: unknown; preview?: unknown } = {}) {
    let installed = '2026.12.12'
    const asked: string[] = []
    const fetch: Fetch = (url) => {
      asked.push(url)
      if (url.includes('denoland')) return Promise.resolve(Response.json(sameDeno))
      const isPreview = url.includes('/yt-dlp/yt-dlp-nightly-builds/')
      const answer = isPreview
        ? (answers.preview ?? preview)
        : (answers.stable ?? release('yt-dlp/yt-dlp', '2026.12.12'))
      if (answer === 'offline') return Promise.reject(new TypeError('fetch failed'))
      return Promise.resolve(Response.json(answer))
    }
    const install = vi.fn((_name: string, { version }: { version: string }) => {
      installed = version
      return Promise.resolve()
    })
    const updates = new EngineUpdates({
      engines: UPDATABLE_ENGINES,
      programs: () =>
        Promise.resolve({ ytDlp: program(installed), js: program('2.9.9') } as Programs),
      newest: (name, channel) => latestRelease(sourceOf(name, channel), fetch),
      install,
      previousVersions: () => Promise.resolve({}),
      usePrevious: () => Promise.reject(new Error('not used')),
      useStable: () => {
        installed = '2026.12.12'
        return Promise.resolve()
      },
    })
    return { updates, install, asked }
  }
  const ytDlp = { name: 'yt-dlp', installed: '2026.12.12', update: null, previous: null }

  it('are used only when they are chosen, and one step goes back', async () => {
    const { updates, asked } = setUp()
    expect(await updates.check()).toMatchObject({ channel: 'stable', engines: [ytDlp, {}] })
    expect(asked.filter((url) => url.includes('nightly'))).toEqual([])

    expect(await updates.useChannel('preview')).toMatchObject({
      channel: 'preview',
      engines: [{ installed: PREVIEW, update: null }, {}],
      problem: null,
    })
    expect(await updates.useChannel('stable')).toMatchObject({
      channel: 'stable',
      engines: [ytDlp, {}],
      problem: null,
    })
  })

  it('come from their own address, and so do their updates', async () => {
    const answers = { preview }
    const { updates, install, asked } = setUp(answers)
    await updates.useChannel('preview')
    expect(install).toHaveBeenCalledExactlyOnceWith('yt-dlp', {
      version: PREVIEW,
      url: `https://github.com/yt-dlp/yt-dlp-nightly-builds/releases/download/${PREVIEW}/yt-dlp.exe`,
      bytes: 5,
      sha256: SUM,
    })
    asked.length = 0
    answers.preview = release('yt-dlp/yt-dlp-nightly-builds', '2026.12.23.232701')
    expect((await updates.check()).engines[0]?.update).toBe('2026.12.23.232701')
    expect(asked[0]).toBe(
      'https://api.github.com/repos/yt-dlp/yt-dlp-nightly-builds/releases/latest',
    )
    expect((await updates.install()).engines[0]?.installed).toBe('2026.12.23.232701')
  })

  it.each([
    ['has a wrong checksum', new Error('wrong checksum'), 'could not be installed'],
    ['does not work', new SelfTestError('no clip'), "did not pass Grabmux's test"],
    [
      'needs a newer Python',
      new SelfTestError(
        'python ended with 1: ImportError: You are using an unsupported version of Python. Only Python versions 3.15 and above are supported by yt-dlp',
      ),
      'needs a newer Python',
    ],
  ])('are left out when one %s', async (_name, error, reason) => {
    const { updates, install } = setUp()
    install.mockRejectedValue(error)
    const status = await updates.useChannel('preview')
    expect(status).toMatchObject({ channel: 'stable', engines: [ytDlp, {}] })
    expect(status.problem).toContain(`The yt-dlp preview ${reason}`)
    expect(status.problem).toContain('Grabmux keeps using version 2026.12.12.')
  })

  it.each([
    ['offline', 'offline', 'could not check'],
    [
      'not newer',
      release('yt-dlp/yt-dlp-nightly-builds', '2026.12.10.232701'),
      'There is no preview that is newer',
    ],
  ])('change nothing when they are %s', async (_name, preview, problem) => {
    const { updates, install } = setUp({ preview })
    const status = await updates.useChannel('preview')
    expect(status.channel).toBe('stable')
    expect(status.problem).toContain(problem)
    expect(install).not.toHaveBeenCalled()
  })

  it('are offered once, and only when the newest stable version does not help', async () => {
    const { updates } = setUp()
    expect(await updates.lookForFix()).toBe('none')
    expect(await updates.lookForFix(true)).toBe('preview')
    expect(await updates.lookForFix(true)).toBe('preview-known')
    await updates.useChannel('preview')
    expect(await updates.lookForFix(true)).toBe('none')
  })

  it.each([
    ['a newer stable version exists', { stable: newestYtDlp }, 'available'],
    ['no preview can be found', { preview: 'offline' }, 'none'],
    [
      'the preview is older',
      { preview: release('yt-dlp/yt-dlp-nightly-builds', '2026.12.10.232701') },
      'none',
    ],
  ])('are not offered when %s', async (_name, answers, expected) => {
    expect(await setUp(answers).updates.lookForFix(true)).toBe(expected)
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
    ['a version of the other kind', release('yt-dlp/yt-dlp', '2026.12.22.232701')],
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
