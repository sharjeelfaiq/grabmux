// Collects everything a release page needs in dist/release. Run it after
// `npm run installer` and `npm run sources`.
import { execFile } from 'node:child_process'
import { copyFile, cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import project from '../package.json' with { type: 'json' }
import { sha256 } from '../src/main/engines/record.ts'

const root = join(import.meta.dirname, '..')
const dist = join(root, 'dist')
const folder = join(dist, 'release')
const licences = join(dist, 'licences')
const setup = `Grabmux-Setup-${project.version}.exe`

const updateFile = await readFile(join(dist, 'latest.yml'), 'utf8')
if (!updateFile.split(/\r?\n/).includes(`version: ${project.version}`)) {
  throw new Error(`dist/latest.yml is not for version ${project.version}`)
}

for (const path of [folder, licences]) {
  await rm(path, { recursive: true, force: true })
  await mkdir(path, { recursive: true })
}
// Installed copies of Grabmux find an update with latest.yml, and download less with the blockmap.
for (const name of [setup, `${setup}.blockmap`, 'latest.yml']) {
  await copyFile(join(dist, name), join(folder, name))
}
await cp(join(dist, 'sources'), folder, { recursive: true })

const unpacked = join(dist, 'win-unpacked')
const texts = [
  [join(root, '../LICENSE'), 'grabmux.txt'],
  [join(unpacked, 'resources', 'licences', 'packages.txt'), 'packages.txt'],
  [join(unpacked, 'resources', 'engines', 'licences', 'yt-dlp.txt'), 'yt-dlp.txt'],
  [join(unpacked, 'resources', 'engines', 'licences', 'deno.txt'), 'deno.txt'],
  [join(unpacked, 'resources', 'engines', 'licences', 'ffmpeg.txt'), 'ffmpeg.txt'],
  [join(unpacked, 'LICENSE.electron.txt'), 'electron.txt'],
  [join(unpacked, 'LICENSES.chromium.html'), 'chromium.html'],
] as const
for (const [from, name] of texts) await copyFile(from, join(licences, name))
const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
await promisify(execFile)(tar, ['-a', '-cf', join(folder, 'licences.zip'), '-C', licences, '.'])

const names = (await readdir(folder)).sort()
const sums = await Promise.all(
  names.map(async (name) => `${await sha256(join(folder, name))}  ${name}`),
)
await writeFile(join(folder, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`)
console.log(sums.join('\n'))
