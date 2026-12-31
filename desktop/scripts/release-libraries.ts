// Collects the source code of every library inside the FFmpeg for Windows, for the page of a release. It fetches what
// the build scripts of this FFmpeg fetched, at the same commits, and writes a list of it. docs/licences.md explains it.
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Library } from './ffmpeg-libraries.ts'
import { findPieces, labelOf, type Piece } from './ffmpeg-pieces.ts'
import {
  downloadChecked,
  each,
  fromSubversion,
  isLicence,
  isSubversion,
  openBuildScripts,
  Repository,
  run,
  tar,
  type Source,
} from './ffmpeg-sources.ts'
import { LEFT_OUT } from './ffmpeg-steps.ts'
import { openCrate } from './rust-packages.ts'

/** GitHub takes files up to 2 GB. */
const LARGEST = 1.9e9

/** Fetches one piece into `target`, and says what the list tells about it. */
async function fetchPiece(work: string, target: string, piece: Piece): Promise<string> {
  const { url, commit, names, listed, belongs, archive, crate, without = [] } = piece
  // The name of one that is not listed already says where it belongs.
  const folders = listed ? belongs.map((folder) => `  belongs in ${folder}`) : []
  const tell = (titles: string[], place: string, file: string) =>
    [...titles, `  ${place}`, ...folders, `  ${file}`].join('\n')
  if (crate) {
    const opened = await openCrate(work, crate)
    const file = `crates/${crate.name}-${crate.version}.crate`
    await writeFile(join(target, file), opened.archive)
    await opened.close()
    return tell([opened.title], `${url} SHA-256 ${crate.sum}`, file)
  }
  if (archive) {
    const { name, sum } = archive
    await writeFile(join(target, name), await downloadChecked({ url, sum }))
    const titles = listed ? names : names.map((one) => `${one} (its licence is in the archive)`)
    return tell(titles, `${url} SHA-256 ${sum}`, name)
  }
  const label = `${labelOf(piece)}-${commit}`
  const file = `${label}.tar.gz`
  if (isSubversion(piece)) {
    const folder = await mkdtemp(join(work, 'subversion-'))
    await copySubversion(piece, join(folder, label))
    await run(tar, ['-czf', join(target, file), '-C', folder, label])
    await rm(folder, { recursive: true, force: true })
    return tell(names, `${url} revision ${commit}`, file)
  }
  const repository = await Repository.open(work, piece, without)
  await repository.pack(join(target, file), label, without)
  const exact = await repository.commit()
  const licences = (await repository.names()).filter(isLicence).join(', ')
  await repository.close()
  const licence = licences ? `its licence is in ${licences}` : 'its files name their licence'
  const titles = listed ? names : names.map((name) => `${name} (${licence})`)
  const version = exact === commit ? commit : `${commit}, commit ${exact}`
  const missing = without.map((path) => `, without ${path}, which the build deletes`).join('')
  return tell(titles, `${url} ${version}${missing}`, file)
}

/** The files of one version in Subversion. The folders are read one after another, to be gentle. */
async function listSubversion(source: Source, folder = ''): Promise<string[]> {
  const page = (await fromSubversion(source, folder)).toString()
  const links = [...page.matchAll(/<li><a href="([^"?]+)/g)].map(([, link]) => link!)
  const files: string[] = []
  for (const link of links.filter((link) => link !== '../')) {
    if (!/^(?!\.\.?\/?$)[^\\/:]+\/?$/.test(decodeURIComponent(link))) {
      throw new Error(`${source.url} has a strange name: ${link}`)
    }
    const path = folder + link
    files.push(...(link.endsWith('/') ? await listSubversion(source, path) : [path]))
  }
  return files
}

async function copySubversion(source: Source, target: string): Promise<void> {
  const files = await listSubversion(source)
  if (files.length === 0) throw new Error(`${source.url} shows no files`)
  await each(files, async (path) => {
    const file = join(target, decodeURIComponent(path))
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, await fromSubversion(source, path))
  })
}

/** Does the work with the build scripts in a folder that is gone afterwards. */
async function withPieces<Out>(
  buildScripts: Buffer,
  libraries: Library[],
  use: (work: string, pieces: Piece[]) => Promise<Out>,
): Promise<Out> {
  const work = await mkdtemp(join(tmpdir(), 'grabmux-sources-'))
  try {
    const scripts = await openBuildScripts(work, buildScripts)
    return await use(work, await findPieces(work, scripts, libraries))
  } finally {
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

/** Only finds out what there is to fetch, and says how many things. */
export const planLibrarySources = (buildScripts: Buffer, libraries: Library[]) =>
  withPieces(buildScripts, libraries, async (_, pieces) => pieces.length)

/** Puts `<name>-source.tar` and its list `<name>.txt` into the folder. */
export const collectLibrarySources = (
  folder: string,
  name: string,
  { url, archive }: { url: string; archive: Buffer },
  libraries: Library[],
): Promise<{ file: string; list: string }> =>
  withPieces(archive, libraries, async (work, pieces) => {
    const target = join(work, name)
    await mkdir(join(target, 'crates'), { recursive: true })
    const rows = await each(pieces, async (piece) => {
      const row = await fetchPiece(work, target, piece)
      console.log(row.split('\n')[0])
      return row
    })
    const list = `${name}.txt`
    const file = `${name}-source.tar`
    const text = [
      'Source code of the libraries inside the FFmpeg for Windows that comes with Grabmux',
      `Collected for ${url}\nThese scripts also hold the changes that the build makes to some of the libraries.`,
      `Each part has the name and licence, the address with the exact version, the folder of another\nproject where it belongs if there is one, and the file in ${file}.`,
      'The build of rav1e takes the newest version of the Rust package cc, which may be newer than the one\nhere. cc only helps to build, and nothing of it is in this FFmpeg.',
      `The build scripts fetch these too, but nothing of them is in this FFmpeg:\n${LEFT_OUT.map(({ why }) => why).join('\n')}`,
      ...rows,
    ]
    await writeFile(join(target, list), `${text.join('\n\n')}\n`)
    await writeFile(join(folder, list), `${text.join('\n\n')}\n`)
    await run(tar, ['-cf', join(folder, file), '-C', work, name])
    const { size } = await stat(join(folder, file))
    if (size > LARGEST) throw new Error(`${file} is too large for GitHub. Split it`)
    return { file, list }
  })
