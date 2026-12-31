// Finds and fetches the source code of the libraries inside the FFmpeg for Windows. The build scripts of this FFmpeg
// name the address and the version of each. `npm run ffmpeg-licences` and `npm run sources` both use it.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'

export const run = promisify(execFile)
export const tar = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'tar.exe')

export interface Source {
  url: string
  /** Also the name of a tag, or the number of a version in Subversion. */
  commit: string
}
export interface Inner extends Source {
  path: string
}

/** A finished archive, with its SHA-256. */
export interface Archive {
  url: string
  sum: string
}
/** An archive that a project names in its folder `subprojects`, and the folder in there where it belongs. */
interface Wrapped extends Archive {
  file: string
  folder: string
}

/** Tries again after a pause, because one of more than a hundred servers often stumbles. */
async function retry<Out>(work: () => Promise<Out>): Promise<Out> {
  for (const pause of [2, 10, 30]) {
    try {
      return await work()
    } catch {
      await new Promise((resolve) => setTimeout(resolve, pause * 1000))
    }
  }
  return work()
}

export const download = (url: string): Promise<Buffer> =>
  retry(async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(60_000) })
    if (!response.ok) throw new Error(`${url} answered ${response.status}`)
    return Buffer.from(await response.arrayBuffer())
  })

/** Fetches an archive, which has to have its SHA-256. */
export async function downloadChecked({ url, sum }: Archive): Promise<Buffer> {
  const archive = await download(url)
  if (createHash('sha256').update(archive).digest('hex') !== sum) {
    throw new Error(`Wrong checksum for ${url}`)
  }
  return archive
}

/** Unpacks an archive into a new folder. */
export async function unpack(work: string, archive: Buffer): Promise<string> {
  const target = await mkdtemp(join(work, 'archive-'))
  await writeFile(join(target, 'archive'), archive)
  await run(tar, ['-xf', 'archive'], { cwd: target })
  await rm(join(target, 'archive'))
  return target
}

/** The projects that Shaderc lists in its file DEPS. It stops at an entry that it cannot read. */
function dependenciesIn(text: string): Inner[] {
  const plain = text.replace(/^\s*#.*$/gm, '')
  const values = new Map([...plain.matchAll(/'(\w+)':\s*'([^']*)'/g)].map(([, a, b]) => [a, b]))
  const entries = /^deps = \{([\s\S]*?)^\}/m.exec(plain)?.[1]?.split(/^ *(?=')/m) ?? []
  const found = entries.filter((entry) => entry.trim())
  if (found.length === 0) throw new Error('DEPS names no projects')
  return found.map((entry) => {
    const [, path, value = ''] =
      /^'([\w/.-]+)':\s*((?:Var\('\w+'\)|'[^']*'|[\s+])+),?\s*$/.exec(entry) ?? []
    const pieces = [...value.matchAll(/Var\('(\w+)'\)|'([^']*)'/g)]
    const all = pieces.map(([, name, plain]) => (name ? values.get(name) : plain)).join('')
    const [, url, commit] = /^([^@]+)@([\da-f]{40})$/.exec(all) ?? []
    if (!path || !url || !commit) throw new Error(`DEPS has an unknown entry: ${entry.trim()}`)
    return { path, url, commit }
  })
}

/** Does all of them, some at the same time. After a failure nothing new begins, and nothing is still running. */
export async function each<In, Out>(list: In[], work: (item: In) => Promise<Out>): Promise<Out[]> {
  const results: Out[] = []
  const waiting = [...list.entries()]
  const worker = async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      try {
        results[next[0]] = await work(next[1])
      } catch (error) {
        waiting.length = 0
        throw error
      }
    }
  }
  const ends = await Promise.allSettled(Array.from({ length: 8 }, worker))
  const failed = ends.find((end) => end.status === 'rejected')
  if (failed) throw failed.reason
  return results
}

/** Nothing is left out or changed in an archive, whatever the project or this PC says about its files. */
const AS_IT_IS = '* -export-ignore -export-subst -text -eol -ident -filter -working-tree-encoding\n'

/** One commit of another project. */
export class Repository {
  private readonly folder: string
  private readonly source: Source

  private constructor(folder: string, source: Source) {
    this.folder = folder
    this.source = source
  }

  /** Fetches only the names of the files at first. With `without` it fetches all files but those folders. */
  static async open(work: string, source: Source, without?: string[]): Promise<Repository> {
    const folder = await mkdtemp(join(work, 'source-'))
    const repository = new Repository(folder, source)
    const { url, commit } = source
    const name = /^[\da-f]{40}$/.test(commit) ? commit : `refs/tags/${commit}`
    await repository.git('init', '-q', '--bare')
    const filter = without?.length === 0 ? [] : ['--filter=blob:none']
    await retry(() => repository.git('fetch', '-q', '--depth', '1', ...filter, url, name))
    if (without && without.length > 0) await repository.fetchAllBut(without)
    return repository
  }

  /** The names come first, and then the files that are wanted. */
  private async fetchAllBut(without: string[]): Promise<void> {
    const tree = await this.git('ls-tree', '-r', 'FETCH_HEAD')
    const wanted = [...tree.matchAll(/^\d+ blob ([\da-f]{40})\t(.+)$/gm)]
      .filter(([, , path]) => !without.some((folder) => path!.startsWith(`${folder}/`)))
      .map(([, blob]) => blob!)
    const how = ['--no-write-fetch-head', '--filter=blob:none', '--depth', '1', this.source.url]
    while (wanted.length > 0) {
      // A command line of Windows has no room for more.
      const some = wanted.splice(0, 500)
      await retry(() => this.git('fetch', '-q', ...how, ...some))
    }
  }

  /** Git fetches the file only now, so this may stumble too. */
  read = (file: string) => retry(() => this.git('show', `FETCH_HEAD:${file}`))
  /** The names at the top. */
  names = async () => (await this.git('ls-tree', '--name-only', 'FETCH_HEAD')).trim().split('\n')
  commit = async () => (await this.git('rev-parse', 'FETCH_HEAD^{commit}')).trim()
  close = () => rm(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })

  /** The other projects whose source code is in folders of this one. */
  async allInside(): Promise<Inner[]> {
    const tree = await this.git('ls-tree', '-r', 'FETCH_HEAD')
    const links = [...tree.matchAll(/^160000 commit ([\da-f]{40})\t(.+)$/gm)]
    if (links.length === 0) return []
    const parts = (await this.read('.gitmodules')).split('[submodule ')
    return links.map(([, commit, path]) => {
      const part = parts.find((text) => text.split(/\s*\n\s*/).includes(`path = ${path}`))
      const url = part && /url = (\S+)/.exec(part)?.[1]
      if (!url) throw new Error(`${this.source.url} does not say where ${path} comes from`)
      // Some addresses begin at the one of this project, such as ../other.git
      const whole = url.startsWith('.') ? new URL(url, `${this.source.url}/`).href : url
      return { path: path!, url: whole, commit: commit! }
    })
  }

  dependencies = async () => dependenciesIn(await this.read('DEPS'))

  /** The project in this folder. It is a submodule, or the file DEPS names it. */
  async inside(path: string): Promise<Source> {
    const all = await this.allInside()
    if ((await this.names()).includes('DEPS')) all.push(...(await this.dependencies()))
    const found = all.find((inner) => inner.path === path)
    if (!found) throw new Error(`${this.source.url} has nothing in ${path}`)
    return { url: found.url, commit: found.commit }
  }

  async wrapped(name: string): Promise<Wrapped> {
    const text = await this.read(`subprojects/${name}.wrap`)
    const value = (key: string) => new RegExp(`^${key} *= *(\\S+)`, 'm').exec(text)?.[1]
    const [url, sum, file] = ['source_url', 'source_hash', 'source_filename'].map(value)
    if (!url || !sum || !file) throw new Error(`${name}.wrap names no archive`)
    return { url, sum, file, folder: `subprojects/${value('directory') ?? name}` }
  }

  /** Packs all files of the commit, but not the folders in `without`. */
  async pack(file: string, folder: string, without: string[]): Promise<void> {
    await mkdir(join(this.folder, 'info'), { recursive: true })
    await writeFile(join(this.folder, 'info', 'attributes'), AS_IT_IS)
    const paths = without.map((path) => `:(exclude)${path}`)
    // Without the first option git fetches every file that is missing, also those in `without`.
    const how = ['--worktree-attributes', '--format=tar.gz', `--prefix=${folder}/`, '-o', file]
    await this.git('archive', ...how, 'FETCH_HEAD', '--', '.', ...paths)
  }

  private async git(...args: string[]): Promise<string> {
    // A server that sends nothing for a minute is given up, so that `retry` gets its turn.
    // Nobody is asked for a sign-in when a project has disappeared.
    const settings = [
      ...['core.autocrlf=false', 'credential.helper='],
      ...['http.lowSpeedLimit=1000', 'http.lowSpeedTime=60'],
    ]
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' }
    const options = { maxBuffer: 1 << 26, timeout: 5 * 60_000, env }
    const all = [...settings.flatMap((setting) => ['-c', setting]), '-C', this.folder, ...args]
    return (await run('git', all, options)).stdout
  }
}

/** Unpacks the build scripts and says where the scripts of the libraries are. */
export async function openBuildScripts(work: string, archive: Buffer): Promise<string> {
  const target = await unpack(work, archive)
  const [name] = await readdir(target)
  if (!name) throw new Error('The archive of the build scripts is empty')
  return join(target, name, 'scripts.d')
}

/** The address and the version that a build script names. Some name more than one. */
export function sourceIn(script: string, repo = 1): Source {
  const value = (names: string) =>
    new RegExp(`^SCRIPT_(?:${names})${repo > 1 ? repo : ''}="(.*)"`, 'm').exec(script)?.[1]
  const url = value('REPO')
  const commit = value('COMMIT|REV|TAG')
  if (!url || !commit) throw new Error('A build script names no source code')
  // The other address of the same server. The usual one does not answer everywhere.
  return { url: url.replace('//git.savannah.', '//https.git.savannah.'), commit }
}

/** LAME is the only one in Subversion, and its server shows folders as pages. */
export const isSubversion = ({ url }: Source) => url.startsWith('https://svn.')
export const fromSubversion = ({ url, commit }: Source, file: string) =>
  download(`${url}/${file}?p=${commit}`)

export const isLicence = (file: string) => /^(licen[cs]e|copying|unlicense)/i.test(file)
