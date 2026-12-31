// Finds out what has to be fetched for the source code of every library inside the FFmpeg for Windows. The build scripts
// of this FFmpeg say what they fetched. release-libraries.ts then fetches the same.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { headingOf, type Library } from './ffmpeg-libraries.ts'
import { each, Repository, sourceIn, type Inner, type Source } from './ffmpeg-sources.ts'
import { assertAllListed, stepsOf } from './ffmpeg-steps.ts'
import { cratesIn, type Crate } from './rust-packages.ts'

/** One thing to fetch. */
export interface Piece extends Source {
  /** The libraries in it, or where it belongs if it is none of the list. */
  names: string[]
  listed: boolean
  /** Folders of other projects where the build needs it, such as "lib/sfparse of nghttp3". */
  belongs: string[]
  /** Folders that the build deletes before it begins. */
  without?: string[]
  /** It is a finished archive with this name and SHA-256. */
  archive?: { name: string; sum: string }
  crate?: Crate
}

/** For example madler-zlib. Some addresses have parts that say nothing. */
export const labelOf = ({ url }: Source) =>
  new URL(url).pathname
    .replace(/\.git$/, '')
    .split('/')
    .filter((part) => !['', 'git', 'p', 'svn', 'trunk'].includes(part))
    .slice(-2)
    .join('-')

async function submodulesOf(work: string, source: Source, only: string[] = []): Promise<Inner[]> {
  const repository = await Repository.open(work, source)
  const all = await repository.allInside()
  await repository.close()
  const wanted = only.length > 0 ? all.filter(({ path }) => only.includes(path)) : all
  const deeper = await each(wanted, async (inner) =>
    (await submodulesOf(work, inner)).map((more) => ({
      ...more,
      path: `${inner.path}/${more.path}`,
    })),
  )
  return [...wanted, ...deeper.flat()]
}

/** Everything that one build script fetches. */
async function piecesOf(work: string, scripts: string, part: string, libraries: Library[]) {
  const script = await readFile(join(scripts, part), 'utf8')
  const steps = stepsOf(
    part,
    script,
    libraries.some((library) => library.crates),
  )
  const main = sourceIn(script)
  const owner = libraries[0]!.name
  const named = (names: Library[], otherwise: string, folder?: string) => ({
    names: names.length > 0 ? names.map(headingOf) : [otherwise],
    listed: names.length > 0,
    belongs: folder ? [`${folder} of ${owner}`] : [],
  })
  const folderOf = ({ sourceFolder, inside }: Library) => sourceFolder ?? inside
  const numbers = [...script.matchAll(/^SCRIPT_REPO(\d*)=/gm)].map(([, number]) => +(number || 1))
  const pieces: Piece[] = numbers.map((number) => {
    const source = sourceIn(script, number)
    const own = libraries.filter((one) => !folderOf(one) && !one.wrap && (one.repo ?? 1) === number)
    const without = number === 1 ? steps.without : []
    return { ...source, ...named(own, `${labelOf(source)}, for ${owner}`), without }
  })

  const inner = steps.submodules ? await submodulesOf(work, main, steps.submodules) : []
  const crates = libraries.some((library) => library.crates)
  if (steps.dependencies || steps.wraps.length > 0 || crates) {
    const repository = await Repository.open(work, main)
    if (steps.dependencies) inner.push(...(await repository.dependencies()))
    for (const wrap of steps.wraps) {
      const { url, sum, file, folder } = await repository.wrapped(wrap)
      const own = libraries.filter((library) => library.wrap === wrap)
      const names = named(own, `${wrap}, for ${owner}`, folder)
      pieces.push({ url, commit: '', archive: { name: file, sum }, ...names })
    }
    for (const crate of crates ? cratesIn(await repository.read('Cargo.lock')) : []) {
      pieces.push({ url: crate.url, commit: '', crate, names: [], listed: true, belongs: [] })
    }
    await repository.close()
  }
  for (const { path, url, commit } of inner) {
    const own = libraries.filter((library) => folderOf(library) === path)
    pieces.push({ url, commit, ...named(own, `${path}, inside ${owner}`, path) })
  }
  return pieces
}

/** Joins what several scripts fetch from the same place. */
function joinPieces(pieces: Piece[]): Piece[] {
  const joined = new Map<string, Piece>()
  for (const piece of pieces) {
    const key = `${piece.url.replace(/(\.git)?\/?$/, '').toLowerCase()} ${piece.commit}`
    const same = joined.get(key)
    if (!same) {
      joined.set(key, piece)
      continue
    }
    // The names of the list say more than "inside ...".
    const both = [same, piece]
    const best = both.some(({ listed }) => listed) ? both.filter(({ listed }) => listed) : both
    const names = [...new Set(best.flatMap((one) => one.names))]
    const without = same.without?.filter((path) => piece.without?.includes(path))
    const belongs = [...new Set(both.flatMap((one) => one.belongs))]
    joined.set(key, { ...same, names, listed: same.listed || piece.listed, belongs, without })
  }
  return [...joined.values()]
}

/** Everything to fetch, each thing once. It stops when a library of the list would be missing. */
export async function findPieces(work: string, scripts: string, libraries: Library[]) {
  const parts = [...new Set(libraries.map(({ part }) => part))]
  await assertAllListed(scripts, parts)
  const found = await each(parts, (part) => {
    const own = libraries.filter((library) => library.part === part)
    return piecesOf(work, scripts, part, own)
  })
  const pieces = joinPieces(found.flat())
  const known = new Set(pieces.flatMap(({ names }) => names))
  const missing = libraries.filter((library) => !known.has(headingOf(library)))
  if (missing.length > 0) {
    throw new Error(`No source code for: ${missing.map(({ name }) => name).join(', ')}`)
  }
  return pieces
}
