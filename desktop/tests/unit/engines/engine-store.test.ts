import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EngineStore } from '../../../src/main/engines/store'
import { KEEP_PLAYER } from '@shared/backend/engines/additions/keep-player'
import { compareVersions, isPreview } from '@shared/backend/engines/version'

let root: string
let bundled: string
let data: string

function putEngine(dir: string, version: string, files: Record<string, string>) {
  mkdirSync(dir, { recursive: true })
  const sums: Record<string, string> = {}
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content)
    sums[name] = createHash('sha256').update(content).digest('hex')
  }
  writeFileSync(join(dir, 'installed.json'), JSON.stringify({ version, files: sums }))
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-engines-'))
  bundled = join(root, 'bundled')
  data = join(root, 'data')
  putEngine(join(bundled, 'yt-dlp'), '2026.12.12', { 'yt-dlp.exe': 'yt-dlp' })
  putEngine(join(bundled, 'deno'), '2.9.9', { 'deno.exe': 'deno' })
  putEngine(join(bundled, 'ffmpeg'), 'n9.1', { 'ffmpeg.exe': 'ffmpeg', 'ffprobe.exe': 'ffprobe' })
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const prepare = () => new EngineStore({ bundled, data }).prepare()

describe('EngineStore', () => {
  it('copies yt-dlp and Deno on the first run and leaves FFmpeg with the app', async () => {
    const programs = await prepare()
    expect(programs).toEqual({
      ytDlp: {
        path: join(data, 'yt-dlp', '2026.12.12', 'yt-dlp.exe'),
        version: '2026.12.12',
        keep: {
          cache: join(data, 'yt-dlp', '2026.12.12', 'cache'),
          plugins: join(data, 'yt-dlp', '2026.12.12', 'plugins'),
        },
      },
      js: { path: join(data, 'deno', '2.9.9', 'deno.exe'), version: '2.9.9' },
      ffmpeg: { path: join(bundled, 'ffmpeg', 'ffmpeg.exe'), version: 'n9.1' },
      ffprobe: { path: join(bundled, 'ffmpeg', 'ffprobe.exe'), version: 'n9.1' },
    })
    expect(readFileSync(programs.ytDlp.path, 'utf8')).toBe('yt-dlp')
    expect(readFileSync(programs.js.path, 'utf8')).toBe('deno')
    expect(existsSync(join(data, 'ffmpeg'))).toBe(false)
  })

  it("puts Grabmux's own file for yt-dlp in its place, and repairs it", async () => {
    const { ytDlp } = await prepare()
    const file = join(ytDlp.keep!.plugins, 'grabmux/yt_dlp_plugins/extractor/keep_player.py')
    expect(readFileSync(file, 'utf8')).toBe(KEEP_PLAYER)
    writeFileSync(file, 'changed')
    await prepare()
    expect(readFileSync(file, 'utf8')).toBe(KEEP_PLAYER)
  })

  it('reads as before when that file cannot be written', async () => {
    const { ytDlp } = await prepare()
    rmSync(ytDlp.keep!.plugins, { recursive: true })
    writeFileSync(ytDlp.keep!.plugins, 'This is a file, so it cannot be a folder.')
    expect((await prepare()).ytDlp).toEqual({ path: ytDlp.path, version: ytDlp.version })
  })

  it('does not copy again on a normal run', async () => {
    const { ytDlp } = await prepare()
    const past = new Date('2020-01-01')
    utimesSync(ytDlp.path, past, past)
    await prepare()
    expect(statSync(ytDlp.path).mtime).toEqual(past)
  })

  it.each([
    ['damaged', (file: string) => writeFileSync(file, 'broken')],
    ['missing', (file: string) => rmSync(file)],
  ])('restores a %s copy', async (_name, damage) => {
    const { js: deno } = await prepare()
    damage(deno.path)
    expect(readFileSync((await prepare()).js.path, 'utf8')).toBe('deno')
  })

  it('keeps using a newer version the user already has', async () => {
    await prepare()
    putEngine(join(data, 'yt-dlp', '2027.01.05'), '2027.01.05', { 'yt-dlp.exe': 'newer' })
    writeFileSync(join(data, 'active.json'), '{"yt-dlp":"2027.01.05","deno":"2.9.9"}')
    const { ytDlp } = await prepare()
    expect(ytDlp.version).toBe('2027.01.05')

    writeFileSync(ytDlp.path, 'broken')
    expect((await prepare()).ytDlp.version).toBe('2026.12.12')
  })

  it('switches to a newer version that arrives with the app', async () => {
    await prepare()
    putEngine(join(bundled, 'yt-dlp'), '2027.02.01', { 'yt-dlp.exe': 'from app update' })
    expect(readFileSync((await prepare()).ytDlp.path, 'utf8')).toBe('from app update')
  })

  it('ignores a damaged or unsafe list of active versions', async () => {
    mkdirSync(data)
    for (const text of ['{', 'null', '{"yt-dlp":"..\\\\..\\\\evil"}']) {
      writeFileSync(join(data, 'active.json'), text)
      expect((await prepare()).ytDlp.version).toBe('2026.12.12')
    }
  })

  describe('with a preview of yt-dlp', () => {
    const PREVIEW = '2027.01.07.232701'
    const NEXT = '2027.01.08.232701'
    const store = () => new EngineStore({ bundled, data })
    const versionInUse = async () => (await prepare()).ytDlp.version

    /** Installs one as the app does. Only the download is played by the test. */
    function install(
      version: string,
      { sum, test = () => Promise.resolve() }: { sum?: string; test?: () => Promise<void> } = {},
    ) {
      const file = `yt-dlp ${version}`
      const release = {
        version,
        url: `https://github.com/yt-dlp/yt-dlp-nightly-builds/releases/download/${version}/yt-dlp.exe`,
        bytes: file.length,
        sha256: sum ?? createHash('sha256').update(file).digest('hex'),
      }
      return store().install('yt-dlp', release, () => Promise.resolve(new Response(file)), test)
    }

    it('keeps the stable version through several previews, and goes back to it', async () => {
      await install('2027.01.05')
      await install(PREVIEW)
      await install(NEXT)
      // A new start deletes what nobody needs any more.
      expect(await versionInUse()).toBe(NEXT)
      expect((await store().previousVersions())['yt-dlp']).toBe(PREVIEW)
      await store().useStable()
      const { ytDlp } = await prepare()
      expect(ytDlp.version).toBe('2027.01.05')
      expect(readFileSync(ytDlp.path, 'utf8')).toBe('yt-dlp 2027.01.05')
      expect((await store().previousVersions())['yt-dlp']).toBe(NEXT)
    })

    it('goes back to the version of the app when the stable one is damaged', async () => {
      await install('2027.01.05')
      await install(PREVIEW)
      writeFileSync(join(data, 'yt-dlp', '2027.01.05', 'yt-dlp.exe'), 'broken')
      await store().useStable()
      expect(await versionInUse()).toBe('2026.12.12')
    })

    it.each([
      ['wrong checksum', { sum: 'a'.repeat(64) }],
      ['failed test', { test: () => Promise.reject(new Error('broken')) }],
    ])('refuses one with a %s and leaves nothing of it', async (_name, options) => {
      await prepare()
      await expect(install(PREVIEW, options)).rejects.toThrow()
      expect(await versionInUse()).toBe('2026.12.12')
      expect(existsSync(join(data, 'yt-dlp', PREVIEW))).toBe(false)
    })
  })

  it('reports a damaged bundled copy', async () => {
    writeFileSync(join(bundled, 'deno', 'deno.exe'), 'broken')
    await expect(prepare()).rejects.toThrow('Reinstall')
  })
})

it('knows a preview by its number', () => {
  expect(['2026.12.22.232701', '2026.12.12', '2026.12.12.1', '2.9.9'].map(isPreview)).toEqual([
    true,
    false,
    false,
    false,
  ])
})

it('compares versions by number', () => {
  expect(compareVersions('2026.12.12', '2026.9.30')).toBeGreaterThan(0)
  expect(compareVersions('2026.12.12.1', '2026.12.12')).toBeGreaterThan(0)
  expect(compareVersions('2.9.9', '2.10.0')).toBeLessThan(0)
  expect(compareVersions('2.9.9', '2.9.9')).toBe(0)
})
