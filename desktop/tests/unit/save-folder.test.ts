import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { estimateSpaceNeeded } from '@shared/backend/video/qualities'
import type { VideoDetails, VideoFormat } from '@shared/backend/video/parse-details'
import { checkSaveFolder } from '../../src/main/platform/saving'
import { formatBytes } from '../../../shared/src/format-bytes'

const GB = 1024 ** 3
const free = (bytes: number) => () => Promise.resolve(bytes)
let folder: string

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-folder-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

describe('checkSaveFolder', () => {
  it('accepts a folder with enough room and leaves nothing behind', async () => {
    expect(await checkSaveFolder(folder, 2 * GB, [], free(2 * GB))).toEqual({ ok: true })
    expect(readdirSync(folder)).toEqual([])
  })

  it('reads the real free space', async () => {
    expect(await checkSaveFolder(folder, 1)).toEqual({ ok: true })
    expect(await checkSaveFolder(folder, Number.MAX_SAFE_INTEGER)).toMatchObject({
      problem: 'not-enough-space',
    })
  })

  it('refuses the folders that are deleted with the app', async () => {
    const inside = join(folder, 'Videos')
    mkdirSync(inside)
    for (const own of [folder, folder.toUpperCase()]) {
      expect(await checkSaveFolder(inside, 1, [own])).toMatchObject({ problem: 'folder-of-app' })
      expect(await checkSaveFolder(folder, 1, [own])).toMatchObject({ problem: 'folder-of-app' })
    }
    expect(await checkSaveFolder(folder, 1, [inside, `${folder}-other`])).toEqual({ ok: true })
  })

  it('refuses a missing folder and a file', async () => {
    const file = join(folder, 'file.txt')
    writeFileSync(file, '')
    for (const path of [join(folder, 'gone'), file]) {
      expect(await checkSaveFolder(path, 1)).toMatchObject({ problem: 'folder-missing' })
    }
  })

  it('refuses a folder that Windows protects', async () => {
    const everyone = '*S-1-1-0'
    execFileSync('icacls', [folder, '/deny', `${everyone}:(WD)`])
    try {
      expect(await checkSaveFolder(folder, 1)).toMatchObject({ problem: 'folder-not-writable' })
    } finally {
      execFileSync('icacls', [folder, '/remove:d', everyone])
    }
  })

  it('says how much room is missing', async () => {
    const check = await checkSaveFolder(folder, 3 * GB, [], free(1.5 * GB))
    expect(check).toMatchObject({ ok: false, problem: 'not-enough-space' })
    expect(!check.ok && check.message).toContain('needs about 3.0 GB')
    expect(!check.ok && check.message).toContain('only 1.5 GB is free')
  })

  it('only warns when the size or the free space is unknown', async () => {
    expect(await checkSaveFolder(folder, null, [], free(0))).toMatchObject({
      ok: true,
      warning: expect.stringContaining('unknown') as string,
    })
    const broken = () => Promise.reject(new Error('no answer'))
    expect(await checkSaveFolder(folder, 1, [], broken)).toMatchObject({
      ok: true,
      warning: expect.stringContaining('could not check') as string,
    })
  })
})

describe('estimateSpaceNeeded', () => {
  const video = (format_id: string, vcodec: string, height: number, filesize?: number) =>
    ({ format_id, ext: 'mp4', vcodec, acodec: 'none', height, filesize }) as VideoFormat
  const details = {
    durationSeconds: 60,
    formats: [
      { format_id: '140', ext: 'm4a', vcodec: 'none', acodec: 'mp4a.40.2', filesize: 10 },
      { format_id: '251', ext: 'webm', vcodec: 'none', acodec: 'opus', filesize: 20 },
      video('401', 'av01.0.12M.08', 2160, 4000),
      video('137', 'avc1.640028', 1080, 900),
      video('399', 'av01.0.08M.08', 1080, 500),
    ],
  } as unknown as VideoDetails

  it('counts the streams and the merged file', () => {
    expect(estimateSpaceNeeded(details, { kind: 'best' })).toBe(2 * (4000 + 20))
    expect(estimateSpaceNeeded(details, { kind: 'resolution', resolution: 1080 })).toBe(
      2 * (500 + 20),
    )
    expect(estimateSpaceNeeded(details, { kind: 'compatible' })).toBe(2 * (900 + 10))
  })

  it('counts audio once, because it is not merged', () => {
    expect(estimateSpaceNeeded(details, { kind: 'audio' })).toBe(20)
  })

  it('is unknown when a stream has no size', () => {
    const formats = [...details.formats, video('571', 'av01.0.16M.08', 4320)]
    expect(estimateSpaceNeeded({ ...details, formats }, { kind: 'best' })).toBeNull()
  })
})

it('writes sizes the way Windows does', () => {
  expect([1536, 20 * 1024 ** 2, 1.4 * GB, 2048 * GB].map(formatBytes)).toEqual([
    '1.5 KB',
    '20 MB',
    '1.4 GB',
    '2.0 TB',
  ])
})
