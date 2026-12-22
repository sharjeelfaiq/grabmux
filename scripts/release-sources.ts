// Collects what the licences ask us to publish with a release, in dist/sources:
// the source code of yt-dlp and FFmpeg, and how this FFmpeg was built.
import { execFile } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import engines from '../engines.json' with { type: 'json' }
import { sha256 } from '../src/main/engines/record.ts'

const root = join(import.meta.dirname, '..')
const folder = join(root, 'dist', 'sources')
const { ffmpeg, 'yt-dlp': ytDlp } = engines

const files = [
  { url: ytDlp.source, name: `yt-dlp-${ytDlp.version}-source.tar.gz` },
  { url: ffmpeg.source, name: `ffmpeg-${ffmpeg.version}-source.tar.gz` },
  { url: ffmpeg.buildScripts, name: `ffmpeg-${ffmpeg.version}-build-scripts.tar.gz` },
]

await rm(folder, { recursive: true, force: true })
await mkdir(folder, { recursive: true })
const curl = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'curl.exe')
const run = promisify(execFile)
const list: string[] = []
await Promise.all(
  files.map(async ({ url, name }) => {
    const file = join(folder, name)
    await run(curl, ['-fsSL', '--retry', '3', '-o', file, url])
    list.push(`${name}\n  from ${url}\n  SHA-256 ${await sha256(file)}`)
    console.log(name)
  }),
)
const { stdout } = await run(join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), ['-version'])
await writeFile(join(folder, 'ffmpeg-build-settings.txt'), stdout)
await writeFile(
  join(folder, 'SOURCES.txt'),
  [
    'Source code of the programs that come with Grabmux',
    `yt-dlp ${ytDlp.version}: ${ytDlp.licence}\nIts Windows program also contains other packages. Their licences and homepages are in\nthe yt-dlp licence text that comes with Grabmux.`,
    `FFmpeg ${ffmpeg.version}: ${ffmpeg.licence}\nThe build scripts name the exact version of every library in this build. The settings\nare in ffmpeg-build-settings.txt.`,
    ...list.sort(),
  ].join('\n\n') + '\n',
)
