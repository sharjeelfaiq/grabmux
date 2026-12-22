import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { trimUnfinished } from '../../src/main/video/work-folder'

let folder: string
beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'grabmux-work-'))))
afterEach(() => rmSync(folder, { recursive: true, force: true }))

it('trims unfinished streams only', async () => {
  const content = 'x'.repeat(3000)
  const files = ['video.f1.webm', 'video.f2.webm.part', 'video.f3.mp4.part', 'video.f3.mp4.ytdl']
  for (const name of files) writeFileSync(join(folder, name), content)
  writeFileSync(join(folder, 'video.f4.webm.part'), 'short')
  mkdirSync(join(folder, 'other'))
  await trimUnfinished(folder)
  const sizes = readdirSync(folder)
    .filter((name) => name !== 'other')
    .map((name) => [name, readFileSync(join(folder, name)).length])
  expect(Object.fromEntries(sizes)).toEqual({
    'video.f1.webm': 3000,
    'video.f2.webm.part': 3000 - 1024,
    'video.f3.mp4.part': 3000,
    'video.f3.mp4.ytdl': 3000,
    'video.f4.webm.part': 0,
  })
})
