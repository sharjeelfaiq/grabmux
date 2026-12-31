// Collects the licence texts of all libraries inside the FFmpeg for Windows. Run it after a new FFmpeg stands in
// engines.json: npm run ffmpeg-licences. Its build scripts name the exact source code of each library.
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import engines from '../engines.json' with { type: 'json' }
import { firstLineFor, headingOf, type Library } from './ffmpeg-libraries.ts'
import {
  download,
  downloadChecked,
  each,
  fromSubversion,
  isSubversion,
  openBuildScripts,
  Repository,
  sourceIn,
  unpack,
} from './ffmpeg-sources.ts'
import { cratesIn, openCrate } from './rust-packages.ts'

const folder = join(import.meta.dirname, '..', 'licences')
const { buildScripts } = engines.ffmpeg

interface Text {
  title: string
  from: string
  text: string
}

async function textsOf(work: string, scripts: string, library: Library): Promise<Text[]> {
  const title = headingOf(library)
  let source = sourceIn(await readFile(join(scripts, library.part), 'utf8'), library.repo)
  let read: (file: string) => Promise<string>
  if (isSubversion(source)) {
    const subversion = source
    read = async (file) => (await fromSubversion(subversion, file)).toString()
  } else {
    let repository = await Repository.open(work, source)
    if (library.inside) {
      source = await repository.inside(library.inside)
      repository = await Repository.open(work, source)
    }
    read = repository.read
    if (library.sourceFolder) source = await repository.inside(library.sourceFolder)
    if (library.wrap) {
      const archive = await repository.wrapped(library.wrap)
      const target = await unpack(work, await downloadChecked(archive))
      const [root = ''] = await readdir(target)
      read = (file) => readFile(join(target, root, file), 'utf8')
      source = { url: archive.url, commit: `SHA-256 ${archive.sum}` }
    }
  }
  const files = await Promise.all(library.files.map(read))
  const texts = library.onlyFirstComment ? files.map((text) => text.split('*/')[0]!) : files
  const from = `${source.url} ${source.commit}`
  const own = { title, from, text: texts.map((text) => text.trim()).join('\n\n') }
  // Git gives only the name of another file for a link to it.
  if (texts.length === 0 || texts.some((text) => !text.trim().includes('\n'))) {
    throw new Error(`${library.name} has no real licence text in ${library.files.join(', ')}`)
  }
  console.log(title)
  return [own, ...(library.crates ? await cratesOf(work, await read('Cargo.lock')) : [])]
}

/** Packages of Rust. Some of them only help to build. */
async function cratesOf(work: string, lock: string): Promise<Text[]> {
  const texts = await each(cratesIn(lock), async (crate) => {
    const { title, texts, close } = await openCrate(work, crate)
    const parts = await Promise.all(texts.map((file) => readFile(file, 'utf8').catch(() => '')))
    await close()
    const found = parts.filter(Boolean)
    if (found.length === 0) {
      found.push('These packages bring no text. Their licence stands beside the name.')
    }
    return found.map((text) => ({ title, from: crate.url, text: text.trim() }))
  })
  return texts.flat()
}

const line = '='.repeat(78)
/** The same text stands there only once, with the names of all that have it. */
function joinTexts(texts: Text[]): string {
  const groups = new Map<string, Text[]>()
  for (const text of texts) {
    const key = text.text.replace(/\s+/g, ' ')
    groups.set(key, [...(groups.get(key) ?? []), text])
  }
  return [...groups.values()]
    .map((group) => {
      const names = [...new Set(group.flatMap(({ title, from }) => [`${title}`, `  ${from}`]))]
      return `${line}\n${names.join('\n')}\n${line}\n\n${group[0]!.text}\n`
    })
    .join('\n')
}

const work = await mkdtemp(join(tmpdir(), 'grabmux-licences-'))
try {
  const libraries = JSON.parse(
    await readFile(join(folder, 'ffmpeg-libraries.json'), 'utf8'),
  ) as Library[]
  const scripts = await openBuildScripts(work, await download(buildScripts))
  const texts = (await each(libraries, (library) => textsOf(work, scripts, library))).flat()
  const introduction = [
    'The FFmpeg that comes with Grabmux for Windows contains these libraries of other people.',
    'Under each name stands the address of its source code. Some of the Rust packages only helped to build it.',
    'Version 3 of the LGPL builds on version 3 of the GPL. That is the licence of Grabmux, with a text of its own.',
    firstLineFor(buildScripts),
  ]
  const all = `${introduction.join('\n')}\n\n${joinTexts(texts)}`.replaceAll('\r\n', '\n')
  await writeFile(join(folder, 'ffmpeg-libraries.txt'), all.replace(/[ \t]+$/gm, ''))
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
