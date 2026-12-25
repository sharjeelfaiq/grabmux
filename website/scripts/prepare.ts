/**
 * Makes the files that the website takes from somewhere else, so that each fact has one source:
 * the newest release from GitHub, and the colours, the logo and the pictures from the app.
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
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
await writeFile(path.join(generated, 'releases.json'), JSON.stringify(releases, null, 2))

// ---- Colours

const appStyles = await readFile(path.join(project, 'desktop/src/renderer/src/styles.css'), 'utf8')
const colours = appStyles.match(/^ {2}--color-.+;$/gm) ?? []
if (colours.length < 15) throw new Error("The colours were not found in the app's styles.css")
await writeFile(path.join(generated, 'colours.css'), `@theme {\n${colours.join('\n')}\n}\n`)

// ---- Licences of the typefaces

for (const name of ['Selawik', 'DINish']) {
  await copyFile(
    path.join(website, `fonts/${name}-licence.txt`),
    path.join(website, `public/${name}-licence.txt`),
  )
}

// ---- Logo and icons

const logo = await readFile(path.join(project, 'docs/design/logo.svg'))
await writeFile(path.join(pages, 'icon.svg'), logo)
await copyFile(path.join(project, 'desktop/build/icon.ico'), path.join(pages, 'favicon.ico'))
const logoAt = (size: number) => sharp(logo, { density: (72 * size) / 32 }).resize(size)
await logoAt(180)
  .flatten({ background: '#1d211f' })
  .png()
  .toFile(path.join(pages, 'apple-icon.png'))

// ---- Pictures of the app

/** The part beside the menu, which stays readable on a phone. */
const SMALL = { left: 200, top: 34, width: 728, height: 576 }
for (const theme of ['light', 'dark']) {
  for (const screen of ['downloading', 'video']) {
    const file = path.join(project, `docs/design/pictures/${theme}-${screen}.webp`)
    await copyFile(file, path.join(pictures, `${theme}-${screen}.webp`))
    await sharp(file)
      .extract(SMALL)
      .webp({ quality: 88 })
      .toFile(path.join(pictures, `${theme}-${screen}-small.webp`))
  }
}

/** The picture of a shared link: the logo and the real app, without words to translate. */
const app = await sharp(path.join(project, 'docs/design/pictures/light-downloading.webp'))
  .resize({ width: 800 })
  .extend({ top: 2, bottom: 2, left: 2, right: 2, background: '#171b18' })
  .png()
  .toBuffer()
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#ffc629' } })
  .composite([
    { input: await logoAt(196).png().toBuffer(), left: 72, top: 217 },
    {
      input: await sharp(app).extract({ left: 0, top: 0, width: 804, height: 570 }).toBuffer(),
      left: 340,
      top: 60,
    },
  ])
  .jpeg({ quality: 88 })
  .toFile(path.join(website, 'public/share.jpg'))

const { newest, android } = releases
console.log(`Prepared for ${newest.version}${android ? ` and Android ${android.version}` : ''}`)
