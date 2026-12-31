/**
 * Makes the files that the website takes from somewhere else, so that each fact has one source:
 * the newest release from GitHub, and the colours, the logo and the pictures from the app.
 */
import { copyFile, cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { INDEX_NOW_FILE, INDEX_NOW_KEY } from '../src/lib/index-now.ts'
import { shotFile, SHOTS, type ShotApp } from '../src/lib/shots.ts'
import { readReleases } from '../src/lib/releases.ts'
import { askForReleases } from './ask-releases.ts'

const website = path.join(import.meta.dirname, '..')
const project = path.join(website, '..')
const generated = path.join(website, 'src/generated')
const pages = path.join(website, 'src/app')
const pictures = path.join(website, 'public/pictures')
await Promise.all(
  [generated, path.join(pictures, 'docs')].map((folder) => mkdir(folder, { recursive: true })),
)

// ---- Releases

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
const today = new Date().toISOString().slice(0, 10)
const saved = process.env.SAVED_RELEASES
const releases = saved
  ? { ...readReleases(await readSaved(saved)), countedOn: today }
  : await askForReleases(today)
const versions = JSON.stringify(releases, null, 2)
await writeFile(path.join(generated, 'releases.json'), versions)
// The next build reads it from the website if GitHub refuses to answer.
await writeFile(path.join(website, 'public/releases.json'), versions)

// ---- Colours

const appStyles = await readFile(path.join(project, 'desktop/src/renderer/src/styles.css'), 'utf8')
// Only the table of all colours. Parts of the app, like a panel, give some of them another value.
const table = appStyles.match(/^@theme \{\n(.*?)^\}/ms)?.[1] ?? ''
const colours = table.match(/^ {2}--color-.+;$/gm) ?? []
if (colours.length < 15) throw new Error("The colours were not found in the app's styles.css")
await writeFile(path.join(generated, 'colours.css'), `@theme static {\n${colours.join('\n')}\n}\n`)

// ---- Licence of the typeface

await copyFile(
  path.join(project, 'shared/fonts/google-sans-licence.txt'),
  path.join(website, 'public/google-sans-licence.txt'),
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

const own = path.join(website, 'pictures')
/** As WebP, and as AVIF for the browsers that know it, which is a third smaller (GM-368). */
const isDone = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  )
const shots = Object.entries(SHOTS).flatMap(([app, { screens }]) =>
  screens.flatMap((screen) =>
    (['light', 'dark'] as const).map((theme) => ({
      file: path.join(own, app, `${screen}-${theme}.webp`),
      as: path.join(website, 'public', shotFile(app as ShotApp, screen, theme)),
    })),
  ),
)
await Promise.all(
  shots.map(async ({ file, as }) => {
    const [before, now] = await Promise.all([
      readFile(`${as}.webp`).catch(() => null),
      readFile(file),
    ])
    // Making an AVIF takes seconds, so one of the same picture stays.
    if (before?.equals(now) && (await isDone(`${as}.avif`))) return
    await sharp(now).avif({ quality: 62 }).toFile(`${as}.avif`)
    await copyFile(file, `${as}.webp`)
  }),
)
// What the scene of the start page is made of, and the still pictures in its place.
await cp(path.join(own, 'start'), path.join(pictures, 'start'), { recursive: true })

/** The picture of a shared link: the logo and both apps, without words to translate. */
const framed = (file: string, width: number) =>
  sharp(path.join(own, file))
    .resize({ width })
    .extend({ top: 2, bottom: 2, left: 2, right: 2, background: '#121512' })
    .png()
    .toBuffer()
const app = await framed('pc/downloading-light.webp', 840)
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#ffc629' } })
  .composite([
    { input: await logoAt(196).png().toBuffer(), left: 72, top: 217 },
    {
      input: await sharp(app).extract({ left: 0, top: 0, width: 804, height: 570 }).toBuffer(),
      left: 340,
      top: 60,
    },
    { input: await framed('phone/downloading-light.webp', 230), left: 910, top: 74 },
  ])
  .jpeg({ quality: 88 })
  .toFile(path.join(website, 'public/share.jpg'))

const { newest, android } = releases
console.log(`Prepared for ${newest.version} and Android ${android?.version}`)
