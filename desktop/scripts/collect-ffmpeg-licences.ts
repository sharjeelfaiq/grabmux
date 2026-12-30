// Collects the licence texts of all libraries inside the FFmpeg for Windows. Run it after a new FFmpeg stands in
// engines.json: npm run ffmpeg-licences. Its build scripts name the exact source code of each library.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import engines from '../engines.json' with { type: 'json' }
import { firstLineFor, headingOf, type Library } from './ffmpeg-libraries.ts'

const run = promisify(execFile)
const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')
const folder = join(import.meta.dirname, '..', 'licences')
const { buildScripts } = engines.ffmpeg

interface Text {
  title: string
  from: string
  text: string
}
interface Source {
  url: string
  commit: string
}

async function download(url: string): Promise<Buffer> {
  for (let left = 3; ; left--) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
      if (!response.ok) throw new Error(`${url} answered ${response.status}`)
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      if (left === 0) throw error
    }
  }
}

/** Does all of them, some at the same time. */
async function each<In, Out>(list: In[], work: (item: In) => Promise<Out>): Promise<Out[]> {
  const results: Out[] = []
  const waiting = [...list.entries()]
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      results[next[0]] = await work(next[1])
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker))
  return results
}

/** Reads single files of one commit, without fetching all of the source code. */
class Repository {
  private readonly folder: string
  private readonly source: Source

  private constructor(folder: string, source: Source) {
    this.folder = folder
    this.source = source
  }

  static async open(work: string, source: Source): Promise<Repository> {
    const folder = await mkdtemp(join(work, 'source-'))
    const repository = new Repository(folder, source)
    const { url, commit } = source
    const name = /^[\da-f]{40}$/.test(commit) ? commit : `refs/tags/${commit}`
    await repository.git('init', '-q', '--bare')
    await repository.git('fetch', '-q', '--depth', '1', '--filter=blob:none', url, name)
    return repository
  }

  read = (file: string) => this.git('show', `FETCH_HEAD:${file}`)

  /** Another project whose source code is in a folder of this one. */
  async inside(path: string): Promise<Source> {
    const commit = /commit ([\da-f]{40})/.exec(await this.git('ls-tree', 'FETCH_HEAD', path))?.[1]
    const parts = (await this.read('.gitmodules')).split('[submodule ')
    const part = parts.find((text) => text.split(/\s*\n\s*/).includes(`path = ${path}`))
    const url = part && /url = (\S+)/.exec(part)?.[1]
    if (!commit || !url) throw new Error(`${this.source.url} has nothing in ${path}`)
    return { url, commit }
  }

  private async git(...args: string[]): Promise<string> {
    const options = { maxBuffer: 1 << 26, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }
    return (await run('git', ['-C', this.folder, ...args], options)).stdout
  }
}

/** The address and the version that a build script names. */
async function sourceOf(scripts: string, { part, repo }: Library): Promise<Source> {
  const text = await readFile(join(scripts, part), 'utf8')
  const value = (names: string) =>
    new RegExp(`^SCRIPT_(?:${names})${repo && repo > 1 ? repo : ''}="(.*)"`, 'm').exec(text)?.[1]
  const url = value('REPO')
  const commit = value('COMMIT|REV|TAG')
  if (!url || !commit) throw new Error(`${part} names no source code`)
  // The other address of the same server. The usual one does not answer everywhere.
  return { url: url.replace('//git.savannah.', '//https.git.savannah.'), commit }
}

async function textsOf(work: string, scripts: string, library: Library): Promise<Text[]> {
  const title = headingOf(library)
  let source = await sourceOf(scripts, library)
  let read: (file: string) => Promise<string>
  let repository: Repository | undefined
  if (source.url.startsWith('https://svn.')) {
    const { url, commit } = source
    read = async (file) => (await download(`${url}/${file}?p=${commit}`)).toString()
  } else {
    repository = await Repository.open(work, source)
    if (library.inside) {
      source = await repository.inside(library.inside)
      repository = await Repository.open(work, source)
    }
    read = repository.read
  }
  const files = await Promise.all(library.files.map(read))
  const texts = library.onlyFirstComment ? files.map((text) => text.split('*/')[0]!) : files
  const from = `${source.url} ${source.commit}`
  const own = { title, from, text: texts.map((text) => text.trim()).join('\n\n') }
  if (!own.text) throw new Error(`${library.name} has an empty licence text`)
  console.log(title)
  return [own, ...(library.crates ? await cratesOf(work, await read('Cargo.lock')) : [])]
}

/** Packages of Rust, checked with the sums in Cargo.lock. Some of them only help to build. */
async function cratesOf(work: string, lock: string): Promise<Text[]> {
  const packages = lock.split('[[package]]').flatMap((part) => {
    const value = (name: string) => new RegExp(`^${name} = "(.*)"`, 'm').exec(part)?.[1]
    const [name, version, checksum] = ['name', 'version', 'checksum'].map(value)
    return name && version && checksum ? [{ name, version, checksum }] : []
  })
  const texts = await each(packages, async ({ name, version, checksum }) => {
    const from = `https://static.crates.io/crates/${name}/${name}-${version}.crate`
    const archive = await download(from)
    if (createHash('sha256').update(archive).digest('hex') !== checksum) {
      throw new Error(`Wrong checksum for ${from}`)
    }
    const target = await mkdtemp(join(work, 'crate-'))
    await writeFile(join(target, 'crate'), archive)
    await run(tar, ['-xf', 'crate'], { cwd: target })
    const root = join(target, `${name}-${version}`)
    const licence = /^license = "(.*)"/m.exec(await readFile(join(root, 'Cargo.toml'), 'utf8'))?.[1]
    const files = (await readdir(root)).filter((file) =>
      /^(licen[cs]e|copying|unlicense)/i.test(file),
    )
    const parts = await Promise.all(
      files.map((file) => readFile(join(root, file), 'utf8').catch(() => '')),
    )
    const title = `Rust package ${name} ${version} (${licence ?? 'see the text'})`
    const found = parts.filter(Boolean)
    const texts =
      found.length > 0
        ? found
        : ['These packages bring no text. Their licence stands beside the name.']
    return texts.map((text) => ({ title, from, text: text.trim() }))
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
  await writeFile(join(work, 'scripts.tar.gz'), await download(buildScripts))
  await mkdir(join(work, 'scripts'))
  await run(tar, ['-xf', 'scripts.tar.gz', '-C', 'scripts', '--strip-components', '1'], {
    cwd: work,
  })
  const scripts = join(work, 'scripts', 'scripts.d')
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
