// Collects the licence texts that the app shows, in engine/texts/licences:
//   node scripts/licences.mjs
// The texts of the engine come from scripts/engine/build.sh. This stops if one is missing.
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const target = join(root, 'engine/texts/licences')
mkdirSync(target, { recursive: true })
copyFileSync(join(root, '../LICENSE'), join(target, 'grabmux.txt'))
const line = '='.repeat(78)
const notice = (title, licence, text) =>
  `${line}\n${title}${licence ? ` (${licence})` : ''}\n${line}\n\n${text.trim()}\n`

/** The options of FFmpeg that bring in a library, and its name in engines.json. zlib is a part of Android. */
const FFMPEG_PARTS = { libmp3lame: 'lame', libopus: 'opus', libxml2: 'libxml2', openssl: 'openssl' }
/** What is inside a program has its text below the text of the program. */
const PARTS = {
  'yt-dlp': [],
  python: [
    ...['openssl', 'curl_cffi', 'curl-impersonate', 'cffi', 'libffi', 'pycryptodomex', 'mutagen'],
  ],
  quickjs: [],
  ffmpeg: Object.values(FFMPEG_PARTS),
}
// What FFmpeg is built with stands in its options. A new library there needs its text here.
const NO_LIBRARY = ['zlib', 'shared', 'small', 'jni', 'mediacodec']
const options = readFileSync(join(root, 'scripts/engine/ffmpeg-options.sh'), 'utf8')
for (const [, name] of options.matchAll(/^\s*--enable-([\w-]+)$/gm)) {
  if (!FFMPEG_PARTS[name] && !NO_LIBRARY.includes(name)) {
    throw new Error(`FFmpeg is built with ${name}, and its licence text is missing`)
  }
}
const engines = JSON.parse(readFileSync(join(root, 'engines.json'), 'utf8'))
const inEngine = (name) => readFileSync(join(root, `engine/licences/${name}.txt`), 'utf8')
for (const [program, parts] of Object.entries(PARTS)) {
  const texts = parts.map((name) =>
    notice(
      `${program} contains ${name} ${engines[name].version}`,
      engines[name].licence,
      inEngine(name),
    ),
  )
  writeFileSync(join(target, `${program}.txt`), [inEngine(program), ...texts].join('\n\n'))
}

// What is really in the app is what its bundle was made of.
const folder = mkdtempSync(join(tmpdir(), 'grabmux-licences-'))
const map = join(folder, 'index.map')
execFileSync(
  'npx',
  [
    ...['expo', 'export:embed', '--platform', 'android', '--dev', 'false'],
    ...['--entry-file', 'index.ts', '--bundle-output', join(folder, 'index.bundle')],
    ...['--sourcemap-output', map, '--assets-dest', folder],
  ],
  {
    cwd: root,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' },
  },
)
const parsed = JSON.parse(readFileSync(map, 'utf8'))
const sources = parsed.sources ?? parsed.sections.flatMap((section) => section.map.sources)
const packages = new Set()
for (const source of sources) {
  const start = source.lastIndexOf('/node_modules/')
  const name = /^(@[^/]+\/[^/]+|[^/]+)/.exec(source.slice(start + 14))?.[1]
  if (start >= 0 && name) packages.add(source.slice(0, start + 14) + name)
}

const places = [root, join(root, '..'), '/']
const find = (path) =>
  places.map((place) => join(place, path)).find((it) => existsSync(join(it, 'package.json')))
const textIn = (path) => {
  const file = readdirSync(path).find((name) => /^(licen[cs]e|copying)/i.test(name))
  return file && readFileSync(join(path, file), 'utf8')
}
/** Packages of one project often leave the text to the main one. */
const FROM_MAIN = [
  [/^(@expo\/|expo-|babel-preset-expo)/, 'expo'],
  [/^(@react-native\/|react-native$|metro|hermes)/, 'react-native'],
  [/^(react|scheduler|react-is)$/, 'react'],
]
const missing = []
const notices = [...packages].sort().map((path) => {
  const found = find(path)
  if (!found) return missing.push(path)
  const { name, version, license } = JSON.parse(readFileSync(join(found, 'package.json'), 'utf8'))
  const main = FROM_MAIN.find(([pattern]) => pattern.test(name))?.[1]
  const own = join(import.meta.dirname, 'licences', `${name.replace('/', '__')}.txt`)
  const text =
    textIn(found) ??
    (main && textIn(join(root, 'node_modules', main))) ??
    (existsSync(own) ? readFileSync(own, 'utf8') : undefined)
  if (!text) missing.push(name)
  return notice(`${name} ${version}`, license, text ?? '')
})
if (missing.length > 0) throw new Error(`No licence text for: ${missing.join(', ')}`)

const own = (name) => readFileSync(join(import.meta.dirname, 'licences', name), 'utf8')
const font = notice(
  'Font Google Sans',
  'OFL-1.1',
  readFileSync(join(root, '../shared/fonts/google-sans-licence.txt'), 'utf8'),
)
writeFileSync(
  join(target, 'packages.txt'),
  ['Grabmux includes these open source packages.', ...notices, font, own('android.txt')].join(
    '\n\n',
  ),
)
console.log(`${notices.length} packages`)
