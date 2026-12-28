import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { expect, it } from 'vitest'

// docs/reliability.md says which faults Grabmux survives. Each of them needs a test that is really there.
const root = join(import.meta.dirname, '../../..')
const page = readFileSync(join(root, 'docs/reliability.md'), 'utf8')
const table = (heading: string) =>
  page
    .split(`${heading}\n`)[1]!
    .split('\n#')[0]!
    .split('\n')
    .filter((line) => line.startsWith('|'))
    .slice(2)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )

const testsIn = (...folders: string[]) =>
  folders.flatMap((folder) =>
    readdirSync(join(root, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|tsx|mjs)$/.test(file))
      .map((file) => ({
        name: basename(file).replace(/\.\w+$/, ''),
        text: readFileSync(join(root, folder, file), 'utf8'),
      })),
  )
// Both apps play the scenes that they share.
const scenes = 'shared/tests/engines'
const onWindows = testsIn('desktop/tests', scenes)
const onAndroid = testsIn('mobile/tests', 'mobile/scripts/emulator', scenes)

/** "file: how its title begins", as in the table. */
function isThere(cell: string, tests: typeof onWindows): boolean {
  const [name, title] = cell.split(/: (.*)/s)
  const begins = [`('${title}`, `name: '${title}`, `name: \`${title}`]
  return tests.some((one) => one.name === name && begins.some((text) => one.text.includes(text)))
}

const NOBODY_TRIED = 'on Windows only'
const IMPOSSIBLE = 'cannot happen'
const faults = table('## Faults that Grabmux has to survive')
const commands = table('### In the terminal and for AI apps')
const versions = table('### Survived')

const count = (cells: string[]) => {
  const possible = cells.filter((cell) => cell !== IMPOSSIBLE)
  const tried = possible.filter((cell) => cell !== NOBODY_TRIED)
  return `${tried.length} of ${possible.length}`
}

it('names a test for each fault that Grabmux survives', () => {
  const missing = [
    ...faults.map(([, cell]) => [cell!, onWindows] as const),
    ...faults.map(([, , cell]) => [cell!, onAndroid] as const),
    ...commands.map(([, cell]) => [cell!, onWindows] as const),
  ].filter(([cell, tests]) => cell !== NOBODY_TRIED && cell !== IMPOSSIBLE && !isThere(cell, tests))
  expect(missing.map(([cell]) => cell)).toEqual([])
})

it('says how many it survives now, and no number ever gets worse', () => {
  const now = [
    count(faults.map(([, cell]) => cell!)),
    count(faults.map(([, , cell]) => cell!)),
    count(commands.map(([, cell]) => cell!)),
  ]
  expect(versions.at(-1)!.slice(1)).toEqual(now)
  for (const column of [1, 2, 3]) {
    const counts = versions.map((row) => row[column]!.split(' of ').map(Number))
    for (const [index, [survived, all]] of counts.slice(1).entries()) {
      expect(survived).toBeGreaterThanOrEqual(counts[index]![0]!)
      expect(all).toBeGreaterThanOrEqual(counts[index]![1]!)
    }
  }
})
