// Collects everything a release page needs in dist/release, as desktop/scripts does for Windows:
// the app, the source code that the licences ask for, the licence texts and the checksums.
//   node scripts/release/release-files.mjs <signed app file>
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = join(import.meta.dirname, '../..')
const read = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'))
const { version } = await read('package.json')
const engines = await read('engines.json')
const folder = join(root, 'dist/release')
const fetchScript = join(root, 'scripts/engine/fetch.mjs')
const sum = async (name) =>
  createHash('sha256')
    .update(await readFile(join(folder, name)))
    .digest('hex')

await mkdir(folder, { recursive: true })
if ((await readdir(folder)).length > 0) throw new Error('dist/release is not empty')
await copyFile(process.argv[2], join(folder, `Grabmux-${version}.apk`))

const TITLES = {
  python: 'Python',
  quickjs: 'QuickJS',
  ffmpeg: 'FFmpeg',
  lame: 'LAME',
  opus: 'Opus',
  openssl: 'OpenSSL',
}
const included = Object.entries(engines).filter(([, { onlyForBuild }]) => !onlyForBuild)
const sources = await Promise.all(
  included.map(async ([name, { version, licence, url, source }]) => {
    const file = `${name}-${version}-source.tar.gz`
    // What was built has to be what is published.
    if (url === source) execFileSync('node', [fetchScript, name, join(folder, file)])
    else execFileSync('curl', ['-fsSL', '--retry', '3', '-o', join(folder, file), source])
    return `${TITLES[name] ?? name} ${version}: ${licence}\n${file}\n  from ${source}\n  SHA-256 ${await sum(file)}`
  }),
)
// How the programs were built from it. FFmpeg's licence asks for this.
execFileSync('tar', [
  ...['-czf', join(folder, 'build-scripts.tar.gz'), '-C', root],
  ...['engines.json', 'scripts/engine'],
])
await writeFile(
  join(folder, 'SOURCES.txt'),
  [
    `Source code of the programs that come with Grabmux ${version} for Android`,
    ...sources,
    'build-scripts.tar.gz has the scripts and settings that made these programs for Android.\nscripts/engine/build.sh starts them. Python for Android comes from python.org and is not changed.',
    `The source code of Grabmux itself is the tag android-${version} of\nhttps://github.com/sharjeelfaiq/grabmux`,
  ].join('\n\n') + '\n',
)
execFileSync('zip', ['-qr', join(folder, 'licences.zip'), '.'], {
  cwd: join(root, 'engine/texts/licences'),
})

const names = (await readdir(folder)).sort()
const sums = await Promise.all(names.map(async (name) => `${await sum(name)}  ${name}`))
await writeFile(join(folder, 'SHA256SUMS.txt'), `${sums.join('\n')}\n`)
console.log(sums.join('\n'))
