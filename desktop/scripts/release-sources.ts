// Collects what the licences ask us to publish with a release, in dist/sources: the source code of yt-dlp and mutagen, of
// FFmpeg and of every library inside it, and how this FFmpeg was built. With --plan it only looks whether all of it can
// be found, and leaves dist/sources alone.
import { execFile } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import engines from '../engines.json' with { type: 'json' }
import { sha256 } from '../src/main/engines/record.ts'
import { readLibraryTexts } from './ffmpeg-libraries.ts'
import { download, downloadChecked } from './ffmpeg-sources.ts'
import { findMutagen } from './mutagen-source.ts'
import { collectLibrarySources, planLibrarySources } from './release-libraries.ts'

const root = join(import.meta.dirname, '..')
const folder = join(root, 'dist', 'sources')
const { ffmpeg, 'yt-dlp': ytDlp } = engines
const { libraries } = await readLibraryTexts(root)
const mutagen = await findMutagen(ytDlp.version)

async function collect(): Promise<void> {
  const scripts = `ffmpeg-${ffmpeg.version}-build-scripts.tar.gz`
  const files = [
    { url: ytDlp.source, name: `yt-dlp-${ytDlp.version}-source.tar.gz` },
    { url: ffmpeg.source, name: `ffmpeg-${ffmpeg.version}-source.tar.gz` },
    { url: ffmpeg.buildScripts, name: scripts },
  ]
  await rm(folder, { recursive: true, force: true })
  await mkdir(folder, { recursive: true })
  const curl = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'curl.exe')
  const run = promisify(execFile)
  const list: string[] = []
  const tell = async (name: string, from: string) => {
    list.push(`${name}\n  from ${from}\n  SHA-256 ${await sha256(join(folder, name))}`)
    console.log(name)
  }
  await Promise.all(
    files.map(async ({ url, name }) => {
      await run(curl, ['-fsSL', '--retry', '3', '-o', join(folder, name), url])
      await tell(name, url)
    }),
  )
  const mutagenFile = `mutagen-${mutagen.version}-source.tar.gz`
  await writeFile(join(folder, mutagenFile), await downloadChecked(mutagen))
  await tell(mutagenFile, mutagen.url)

  const build = { url: ffmpeg.buildScripts, archive: await readFile(join(folder, scripts)) }
  const inside = `ffmpeg-${ffmpeg.version}-libraries`
  const sources = await collectLibrarySources(folder, inside, build, libraries)
  await tell(sources.file, `the addresses in ${sources.list}`)
  const { stdout } = await run(join(root, 'vendor', 'ffmpeg', 'ffmpeg.exe'), ['-version'])
  await writeFile(join(folder, 'ffmpeg-build-settings.txt'), stdout)
  await writeFile(
    join(folder, 'SOURCES.txt'),
    [
      'Source code of the programs that come with Grabmux',
      `yt-dlp ${ytDlp.version}: ${ytDlp.licence}\nIts Windows program also contains other packages. Their licences and homepages are in\nthe yt-dlp licence text that comes with Grabmux.`,
      `mutagen ${mutagen.version}: GPL-2.0-or-later\nIt is one of the packages in the Windows program of yt-dlp. Its source code is in\n${mutagenFile}.`,
      `FFmpeg ${ffmpeg.version}: ${ffmpeg.licence}\nThe source code of every library in this build is in ${sources.file}.\n${sources.list} lists each with its licence, address, exact version and file.\nThe build scripts hold the changes that the build makes to them. The settings are in\nffmpeg-build-settings.txt.`,
      ...list.sort(),
    ].join('\n\n') + '\n',
  )
}

if (process.argv.includes('--plan')) {
  const found = await planLibrarySources(await download(ffmpeg.buildScripts), libraries)
  console.log(`mutagen ${mutagen.version} for yt-dlp ${ytDlp.version}`)
  console.log(
    `${found} things with the source code of the libraries inside FFmpeg ${ffmpeg.version}`,
  )
} else {
  await collect()
}
