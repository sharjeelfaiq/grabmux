import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

const top = join(import.meta.dirname, '../../..')
const files = ['shared/src', 'desktop/src/main', 'mobile/src'].flatMap((folder) =>
  readdirSync(join(top, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .map((file) => ({ file, text: readFileSync(join(top, folder, file), 'utf8') })),
)

it('opens every file for FFmpeg and FFprobe with openFile, which allows only some formats', () => {
  const starts = files.filter(({ text }) =>
    /\b(ffmpeg|ffprobe)(\.path)?,\n|\.(ffmpeg|ffprobe)\.path/.test(text),
  )
  expect(starts.length).toBeGreaterThan(8)
  const own = files.filter(({ text }) => /['"]-i['"]/.test(text)).map(({ file }) => file)
  // The second one makes its own picture and sound, and opens nothing.
  expect(own.map((file) => file.replaceAll('\\', '/')).sort()).toEqual([
    'backend/engines/file-formats.ts',
    'engines/self-test.ts',
  ])
})
