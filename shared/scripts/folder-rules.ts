// The rules for the folders in docs/code.md, for any files. check-code.ts runs them.
import { dirname } from 'node:path'
import { importsOf, targets, type SourceFile } from './code-rules.ts'

/** The places that have a folder for each feature. */
const PLACES = [
  'shared/src/backend',
  'shared/src/ui',
  'shared/src/facts',
  'desktop/src/main',
  'desktop/src/renderer/src/features',
  'mobile/src/features',
]
/** Everybody may use everything in it. */
const FACTS = 'shared/src/facts'
/** Folders beside the features that belong to none of them. */
const COMMON = 'common'
const NO_FEATURES = [COMMON, 'database', 'platform']
/** The plain building blocks of both apps. */
const PLAIN = ['desktop/src/renderer/src/ui', 'mobile/src/ui']
/** The tests here stand in the same folders. */
const TESTS = ['shared/tests', 'desktop/tests/unit', 'mobile/tests/unit']

/** For each place and feature, the files that other features may use, without their ending. */
export type OpenFiles = Record<string, Record<string, readonly string[]>>

/** Two features that need each other. */
export interface Circle {
  place: string
  /** The import from the first to the second would close a circle. */
  from: string
  to: string
  why: string
}

interface Home {
  place: string
  folder: string
  /** From the folder on, without its ending. */
  file: string
}

function homeOf(path: string, places: readonly string[]): Home | undefined {
  const place = places.find((one) => path.startsWith(`${one}/`))
  const [folder, ...file] = path.slice((place?.length ?? 0) + 1).split('/')
  if (!place || !folder || file.length === 0) return undefined
  return { place, folder, file: file.join('/').replace(/\.\w+$/, '') }
}

/** The names in the first column of the table of features. */
export const featuresIn = (codePage: string): string[] =>
  [...(codePage.split('\n## The features\n')[1] ?? '').matchAll(/^\| `([\w-]+)` +\|/gm)].map(
    ([, name]) => name!,
  )

/** Folders that the table of features does not have. */
export function findUnknown(paths: readonly string[], features: readonly string[]): string[] {
  const known = new Set([...features, ...NO_FEATURES])
  const folders = paths.flatMap((path) => {
    const home = homeOf(path, [...PLACES, ...TESTS])
    return home && !known.has(home.folder) ? `${home.place}/${home.folder}` : []
  })
  return [...new Set(folders)].map(
    (folder) => `${folder} is not in the table of features in docs/code.md`,
  )
}

export function findFull(paths: readonly string[], most: number): string[] {
  const counts = new Map<string, number>()
  for (const path of paths) counts.set(dirname(path), (counts.get(dirname(path)) ?? 0) + 1)
  return [...counts].flatMap(([folder, count]) =>
    count > most ? `${folder} has ${count} files side by side, more than ${most}` : [],
  )
}

interface Use {
  by: string
  home?: Home
  target: Home
  isType: boolean
}

/** Every import of a file that stands in a folder of a feature, or in one beside them. */
function usesIn(code: readonly SourceFile[]): Use[] {
  const known = new Set(code.map(({ path }) => path))
  return code.flatMap((file) =>
    importsOf(file).flatMap(({ from, isType = false }) =>
      targets(file.path, from, known).flatMap((path) => {
        const target = homeOf(path, PLACES)
        return target ? { by: file.path, home: homeOf(file.path, PLACES), target, isType } : []
      }),
    ),
  )
}

/** Imports past the files that are meant for others, and files that nobody else uses any more. */
export function findPast(code: readonly SourceFile[], open: OpenFiles): string[] {
  const used = new Set<string>()
  const past = usesIn(code).flatMap(({ by, home, target }) => {
    const { place, folder, file } = target
    if (place === FACTS || NO_FEATURES.includes(folder)) return []
    if (PLAIN.some((one) => by.startsWith(`${one}/`)) || home?.folder === COMMON) {
      return `${by} imports ${folder}/${file}, but ui and common know no feature`
    }
    // What belongs to no feature, like a page, puts them together.
    if (!home || home.folder === folder || NO_FEATURES.includes(home.folder)) return []
    const names = open[place]?.[folder] ?? []
    used.add(`${place}/${folder}/${file}`)
    if (names.includes(file)) return []
    const others = names.length > 0 ? `Others may use ${names.join(', ')}` : 'Nothing there is open'
    return `${by} imports ${file} of ${place}/${folder}. ${others}, see shared/scripts/features.ts`
  })
  const idle = Object.entries(open).flatMap(([place, folders]) =>
    Object.entries(folders).flatMap(([folder, names]) =>
      names.flatMap((name) =>
        used.has(`${place}/${folder}/${name}`)
          ? []
          : `shared/scripts/features.ts opens ${place}/${folder}/${name}, which no other feature uses`,
      ),
    ),
  )
  return [...new Set(past), ...idle]
}

/** The way from a folder back to itself, if there is one. */
function wayBack(start: string, next: ReadonlyMap<string, ReadonlySet<string>>) {
  const ways = [[start]]
  const seen = new Set<string>()
  for (const way of ways) {
    for (const folder of next.get(way.at(-1)!) ?? []) {
      if (folder === start) return [...way, folder]
      if (!seen.has(folder)) ways.push([...way, folder])
      seen.add(folder)
    }
  }
  return undefined
}

/** Features that need each other while the app runs. Imports of types are gone then. */
export function findCircles(code: readonly SourceFile[], listed: readonly Circle[]): string[] {
  const uses = usesIn(code).filter(
    ({ home, target, isType }) =>
      !isType && home?.place === target.place && home.folder !== target.folder,
  )
  return PLACES.flatMap((place) => {
    const pairs = new Map(
      uses.flatMap(({ by, home, target }) =>
        target.place === place ? [[`${home!.folder} ${target.folder}`, by] as const] : [],
      ),
    )
    const circles = listed.filter((one) => one.place === place)
    const next = new Map<string, Set<string>>()
    for (const pair of pairs.keys()) {
      const [from, to] = pair.split(' ') as [string, string]
      if (circles.some((one) => one.from === from && one.to === to)) continue
      next.set(from, (next.get(from) ?? new Set()).add(to))
    }
    const found = new Map<string, string>()
    for (const folder of next.keys()) {
      const way = wayBack(folder, next)
      if (!way) continue
      const [from, to] = way as [string, string]
      const file = pairs.get(`${from} ${to}`)
      // The same circle, whichever of its folders comes first.
      const name = way.slice(1).toSorted().join(' ')
      if (!found.has(name)) {
        found.set(name, `${place} has a circle: ${way.join(' > ')}. It begins in ${file}`)
      }
    }
    // Without the pair on the list, there has to be a circle.
    const idle = circles.flatMap(({ from, to }) => {
      const all = new Map([...next, [from, new Set([...(next.get(from) ?? []), to])]])
      return pairs.has(`${from} ${to}`) && wayBack(from, all)
        ? []
        : `shared/scripts/features.ts lists the circle ${from} > ${to} in ${place}, which is gone`
    })
    return [...found.values(), ...idle]
  })
}
