// Names code that nobody uses, code that is there twice, and files that have grown too large.
// The limits are in AGENTS.md. Run it with `npm run check-code` in shared/.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { findDoubles, findUnused, findUnusedMembers, parse, type SourceFile } from './code-rules.ts'
import { findUnsent } from './message-rules.ts'

const ROOT = resolve(import.meta.dirname, '../..')
/** These are checked. */
const CODE = [
  'shared/src',
  'shared/scripts',
  'desktop/src',
  'desktop/scripts',
  'mobile/src',
  'mobile/modules',
]
/** Here only code without a use is looked for. */
const ALSO = ['scripts', '.github/scripts', 'mobile/scripts']
/** These only show what is used. */
const USERS = [
  'shared/platform',
  'shared/tests',
  'desktop/tests',
  'mobile/tests',
  'desktop/electron.vite.config.ts',
  'mobile/index.ts',
  'mobile/app.config.ts',
  'website/src',
]
/** What the user sees of the apps. Only these send requests to the backend. */
const SCREENS = ['shared/src/ui/', 'desktop/src/renderer/', 'mobile/src/']
function findFiles(place: string): string[] {
  if (/\.\w+$/.test(place)) return [place]
  return readdirSync(join(ROOT, place), { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && /\.([cm]js|tsx?)$/.test(entry.name))
    .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .filter((path) => !path.includes('node_modules'))
}

const read = (place: string): SourceFile[] =>
  findFiles(place).map((path) =>
    parse(path, readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n')),
  )

function readLimits() {
  const text = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8')
  const limit = (name: string): number => {
    const value = new RegExp(`\\| ${name} +\\| ([\\d,]+) `).exec(text)?.[1]
    if (!value) throw new Error(`AGENTS.md has no limit for "${name}"`)
    return Number(value.replace(',', ''))
  }
  return { fileLength: limit('Length of a file'), sameTokens: limit('The same code twice') }
}

const limits = readLimits()
const code = CODE.flatMap(read)
const watched = [...code, ...ALSO.flatMap(read)]
const all = [...watched, ...USERS.flatMap(read)]
const problems = [
  ...findUnused(watched, all),
  ...findUnusedMembers(watched, all),
  ...findUnsent(
    code.filter(({ path }) => path.startsWith('shared/src/messages/')),
    code.find(({ path }) => path === 'shared/src/client.ts')!,
    code.filter(({ path }) => SCREENS.some((folder) => path.startsWith(folder))),
  ),
  ...findDoubles(code, limits.sameTokens),
  // The scripts are not part of the apps, and each does one thing from start to end.
  ...code.flatMap(({ path, text }) =>
    !path.startsWith('desktop/scripts/') && text.length > limits.fileLength
      ? `${path} has ${text.length} characters, more than ${limits.fileLength}`
      : [],
  ),
]
for (const problem of problems) console.error(problem)
if (problems.length > 0) {
  console.error(`\n${problems.length} to clean up. AGENTS.md explains the limits.`)
  process.exitCode = 1
} else {
  console.log(`${watched.length} files are fine.`)
}
