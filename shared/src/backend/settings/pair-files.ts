/** What a list says about a file. Lists of older versions do not know its size. */
export interface WantedFile {
  /** Folders and a name with "/" between them. */
  place: string
  bytes?: number | undefined
}

export interface FoundFile {
  place: string
  /** Null if whoever keeps the file does not say it. */
  bytes: number | null
}

interface Pair {
  /**
   * The numbers of the files that can be it, the best one first. That one is meant for nobody else. The others are
   * for the case that it cannot be read or has another size than it should.
   */
  found: number[]
  /** Nothing was found, but there is a file with this name and another size. */
  isChanged: boolean
}

export const nameOf = (place: string): string => place.split('/').at(-1) ?? place

/** Devices write accents in two ways, and Windows does not care about capital letters. */
const plain = (text: string): string => text.normalize('NFC').toLowerCase()
/** Google Drive and others write " (1)" into the name of a second file. */
const withoutNumber = (name: string): string => name.replace(/ \(\d+\)(?=\.[^.]*$)/, '')

const keyOf = (rule: string, text: string, bytes?: number): string =>
  JSON.stringify([rule, plain(text), bytes])

/** More files that look the same are not a backup of Grabmux, and comparing them all would take minutes. */
const MOST_ALIKE = 100

/** Everything by which a file can be looked up. */
function keysOf({ place, bytes }: FoundFile): string[] {
  const name = nameOf(place)
  const always = [keyOf('only place', place), keyOf('only name', name)]
  if (bytes === null) return [...always, keyOf('unknown size', name)]
  const bare = withoutNumber(name)
  return [
    ...always,
    keyOf('place', place, bytes),
    keyOf('name', name, bytes),
    ...(bare === name ? [] : [keyOf('numbered', bare, bytes)]),
  ]
}

/** The best way to know a file again is the first one. */
const RULES = ['place', 'name', 'numbered', 'unknown size', 'only place', 'only name'] as const

/**
 * Finds the files of a list in a folder, or among those that the user has chosen. For each file of the list, "wanted"
 * has the places where it can be. Size and name have to fit, because a wrong file is worse than none.
 */
export function pairUp(
  wanted: readonly (readonly WantedFile[])[],
  found: readonly FoundFile[],
): Pair[] {
  const byKey = new Map<string, number[]>()
  for (const [index, file] of found.entries()) {
    for (const key of keysOf(file)) {
      const same = byKey.get(key)
      if (!same) byKey.set(key, [index])
      else if (same.length < MOST_ALIKE) same.push(index)
    }
  }
  const withKey = (key: string): readonly number[] => byKey.get(key) ?? []

  const look = (rule: (typeof RULES)[number], { place, bytes }: WantedFile) => {
    const name = nameOf(place)
    switch (rule) {
      case 'place':
        return bytes === undefined ? [] : withKey(keyOf(rule, place, bytes))
      case 'name':
      case 'numbered':
        return bytes === undefined ? [] : withKey(keyOf(rule, name, bytes))
      case 'unknown size':
        // It can be compared after copying.
        return bytes === undefined ? [] : withKey(keyOf(rule, name))
      case 'only place':
      case 'only name': {
        // Of several, nobody knows which one it is. A phone hands over files without folders, so even a place can
        // be there twice.
        const text = rule === 'only place' ? place : name
        const same = bytes === undefined ? withKey(keyOf(rule, text)) : []
        return same.length === 1 ? same : []
      }
    }
  }

  /** Two entries can have the same file, and then both get it. */
  const sameFile = ({ place, bytes }: WantedFile) => keyOf('same', place, bytes)
  const takenBy = new Map<number, string>()
  const firsts = new Map<number, number>()
  for (const rule of RULES) {
    for (const [index, files] of wanted.entries()) {
      if (firsts.has(index)) continue
      for (const file of files) {
        const owner = sameFile(file)
        const first = look(rule, file).find((one) => (takenBy.get(one) ?? owner) === owner)
        if (first === undefined) continue
        takenBy.set(first, owner)
        firsts.set(index, first)
        break
      }
    }
  }

  return wanted.map((files, index) => {
    const first = firsts.get(index)
    if (first === undefined) {
      const isChanged = files.some(({ place, bytes }) =>
        withKey(keyOf('only name', nameOf(place))).some((one) => {
          const size = found[one]!.bytes
          return bytes !== undefined && size !== null && size !== bytes && !takenBy.has(one)
        }),
      )
      return { found: [], isChanged }
    }
    const others = RULES.flatMap((rule) => files.flatMap((file) => look(rule, file)))
    // A file without a size may be meant for somebody else, but the copy tells whose it is.
    const usable = others.filter((one) => !takenBy.has(one) || found[one]!.bytes === null)
    return { found: [...new Set([first, ...usable])], isChanged: false }
  })
}
