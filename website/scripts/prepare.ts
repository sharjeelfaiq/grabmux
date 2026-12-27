/**
 * Makes the files that the website takes from somewhere else, so that each fact has one source:
 * the newest release from GitHub, and the colours, the logo and the pictures from the app.
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp, { type Region } from 'sharp'
import { INDEX_NOW_FILE, INDEX_NOW_KEY } from '../src/lib/index-now.ts'
import { phonePicture, picturesOf, type Screen } from '../src/lib/pictures.ts'
import { readReleases } from '../src/lib/releases.ts'

const website = path.join(import.meta.dirname, '..')
const project = path.join(website, '..')
const generated = path.join(website, 'src/generated')
const pages = path.join(website, 'src/app')
const pictures = path.join(website, 'public/pictures')
await Promise.all([generated, pictures].map((folder) => mkdir(folder, { recursive: true })))

// ---- Releases

const API = 'https://api.github.com/repos/sharjeelfaiq/grabmux/releases'

async function ask(address: string): Promise<unknown> {
  const token = process.env.GITHUB_TOKEN
  for (let attempt = 1; ; attempt++) {
    const answer = await fetch(address, {
      headers: {
        accept: 'application/vnd.github+json',
        'user-agent': 'grabmux-website',
        ...(token && { authorization: `Bearer ${token}` }),
      },
    }).catch((error: unknown) => error as Error)
    if (answer instanceof Response && answer.ok) return answer.json()
    const reason = answer instanceof Response ? `status ${answer.status}` : answer.message
    if (attempt === 4) throw new Error(`GitHub did not answer ${address}: ${reason}`)
    await new Promise((resolve) => setTimeout(resolve, attempt * 3000))
  }
}

/** Tests use saved answers, so that they never depend on GitHub. A second file adds a release. */
async function readSaved(files: string): Promise<unknown> {
  const [answers, more] = await Promise.all(
    files
      .split(',')
      .map(
        async (file) => JSON.parse(await readFile(path.resolve(website, file), 'utf8')) as object,
      ),
  )
  return more ? { ...answers, all: [more, ...(answers as { all: object[] }).all] } : answers
}
const saved = process.env.SAVED_RELEASES
const answers: unknown = saved
  ? await readSaved(saved)
  : { latest: await ask(`${API}/latest`), all: await ask(`${API}?per_page=100`) }
const releases = readReleases(answers)
const countedOn = new Date().toISOString().slice(0, 10)
await writeFile(
  path.join(generated, 'releases.json'),
  JSON.stringify({ ...releases, countedOn }, null, 2),
)

// ---- Colours

const appStyles = await readFile(path.join(project, 'desktop/src/renderer/src/styles.css'), 'utf8')
const colours = appStyles.match(/^ {2}--color-.+;$/gm) ?? []
if (colours.length < 15) throw new Error("The colours were not found in the app's styles.css")
await writeFile(path.join(generated, 'colours.css'), `@theme {\n${colours.join('\n')}\n}\n`)

// ---- Licence of the typeface

await copyFile(
  path.join(website, 'fonts/Figtree-licence.txt'),
  path.join(website, 'public/Figtree-licence.txt'),
)

// ---- What tells search engines that a message about changed pages comes from us

await writeFile(path.join(website, 'public', INDEX_NOW_FILE), INDEX_NOW_KEY)

// ---- What tells Android that the app belongs to this address

const certificate = path.join(project, 'mobile/scripts/release/certificate-sha256.txt')
const fingerprint = (await readFile(certificate, 'utf8')).trim().toUpperCase()
if (!/^[0-9A-F]{64}$/.test(fingerprint)) throw new Error('The fingerprint of the app is not there')
const wellKnown = path.join(website, 'public/.well-known')
await mkdir(wellKnown, { recursive: true })
await writeFile(
  path.join(wellKnown, 'assetlinks.json'),
  JSON.stringify([
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: 'app.grabmux',
        sha256_cert_fingerprints: [fingerprint.match(/../g)!.join(':')],
      },
    },
  ]),
)

// ---- Logo and icons

const logo = await readFile(path.join(project, 'docs/design/logo.svg'))
await writeFile(path.join(pages, 'icon.svg'), logo)
await copyFile(path.join(project, 'desktop/build/icon.ico'), path.join(pages, 'favicon.ico'))
const logoAt = (size: number) => sharp(logo, { density: (72 * size) / 32 }).resize(size)
await logoAt(180)
  .flatten({ background: '#ffc629' })
  .png()
  .toFile(path.join(pages, 'apple-icon.png'))

// ---- Pictures of the app

const shown = picturesOf(releases.newest.version)
const design = path.join(project, 'docs/design')
/** As WebP, and as AVIF for the browsers that know it, which is a third smaller (GM-368). */
async function save(name: string, file: string, part?: Region) {
  const picture = part ? sharp(file).extract(part) : sharp(file)
  const as = (type: string) => path.join(pictures, `${name}.${type}`)
  await picture.clone().avif({ quality: 65 }).toFile(as('avif'))
  if (part) await picture.clone().webp({ quality: 88 }).toFile(as('webp'))
  else await copyFile(file, as('webp'))
}
for (const theme of ['light', 'dark']) {
  for (const [screen, { file, small }] of Object.entries(shown)) {
    await save(`${theme}-${screen}`, path.join(design, file(theme)))
    await save(`${theme}-${screen}-small`, path.join(design, file(theme)), small)
    if (releases.android)
      await save(
        `${theme}-${screen}-phone`,
        path.join(design, phonePicture(theme, screen as Screen)),
      )
  }
}

/** The picture of a shared link: the logo and the real apps, without words to translate. */
const framed = (file: string, width: number) =>
  sharp(path.join(design, file))
    .resize({ width })
    .extend({ top: 2, bottom: 2, left: 2, right: 2, background: '#121512' })
    .png()
    .toBuffer()
const app = await framed(shown.downloading.file('light'), 840)
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#ffc629' } })
  .composite([
    { input: await logoAt(196).png().toBuffer(), left: 72, top: 217 },
    {
      input: await sharp(app).extract({ left: 0, top: 0, width: 804, height: 570 }).toBuffer(),
      left: 340,
      top: 60,
    },
    ...(releases.android
      ? [{ input: await framed(phonePicture('light', 'downloading'), 236), left: 910, top: 98 }]
      : []),
  ])
  .jpeg({ quality: 88 })
  .toFile(path.join(website, 'public/share.jpg'))

const { newest, android } = releases
console.log(`Prepared for ${newest.version}${android ? ` and Android ${android.version}` : ''}`)
