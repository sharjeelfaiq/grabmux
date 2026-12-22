import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { tryDownload } from '../../scripts/try-download'
import { serveLocalVideo, type LocalVideo } from './local-video'

const link = 'https://youtu.be/localvid_01'
let root: string
let local: LocalVideo

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'grabmux-try-'))
  local = await serveLocalVideo(join(root, 'server'))
})
afterAll(() => {
  local.server.close()
  rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
})

it('runs the full core and describes the saved file', async () => {
  const lines: string[] = []
  const folder = join(root, 'saved')
  const saved = await tryDownload(
    [link, '1080', folder],
    () => Promise.resolve(local.programs),
    join(root, 'logs'),
    (line) => lines.push(line),
  )
  const text = lines.join('\n')
  expect(saved, text).toBe(true)
  expect(readdirSync(folder)).toEqual(['Local clip [localvid_01].mkv'])
  expect(text).toContain('no 1080p version')
  expect(text).toContain('height=180')
})

it('explains wrong input without starting anything', async () => {
  const none = () => Promise.reject(new Error('Nothing should start'))
  for (const args of [[], [link, 'huge', root], ['https://vimeo.com/1', 'best', root]]) {
    const lines: string[] = []
    expect(await tryDownload(args, none, root, (line) => lines.push(line))).toBe(false)
    expect(lines).toHaveLength(1)
  }
})
