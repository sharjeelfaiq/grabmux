import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { builtinModules } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'

// Each package makes the install longer, needs updates and can bring a fault, also when nothing uses it (GM-323).
const root = join(import.meta.dirname, '../..')
const read = (file) => readFileSync(join(root, file), 'utf8')

/** Looks wrong and is right. A line that is not needed any more has to go. */
const EXCEPTIONS = {
  desktop: {
    'builder-util-runtime':
      'Comes with electron-builder. One test makes the number of the installer with it',
  },
  mobile: {
    electron: 'The scripts for the icons and the preview are started with the one in desktop/',
  },
}

const IMPORTS = [
  // import a from 'x', export { a } from 'x' and import 'x', over several lines too.
  /^\s*(?:import|export)\b(?:[^'"`;()]*?\bfrom)?\s*(['"])([^'"\n]+)\1/gm,
  // import('x'), require('x') and vi.mock('x').
  /\b(?:import|require|require\.resolve|mock|requireActual|importActual)\((['"])([^'"\n]+)\1/g,
  /@(?:import|plugin)\s+(['"])([^'"\n]+)\1/g,
]
/** The packages that a file takes something from, without Node.js and our own names like "@shared/". */
const importsOf = (text) =>
  IMPORTS.flatMap((pattern) => [...text.matchAll(pattern)])
    .map(([, , name]) => name)
    .filter((name) => !/^(\.|node:|@\/|@(shared|app|platform)\/)/.test(name))
    .map((name) => name.split('/', name.startsWith('@') ? 2 : 1).join('/'))
    .filter((name) => !builtinModules.includes(name))

/** What the commands in package.json start, by the names under which a package offers it. */
const COMMANDS = {
  tsc: 'typescript',
  playwright: '@playwright/test',
  'install-electron': 'electron',
}
const commandsOf = (scripts) =>
  Object.values(scripts)
    .flatMap((line) => line.split('&&'))
    .map((command) => command.trim().split(' ')[0])
    .map((name) => COMMANDS[name] ?? name)

/** Its types are for a package or a program that the folder uses. */
const isForTypes = (name, used) =>
  name.startsWith('@types/') && [...used, 'node'].includes(name.slice('@types/'.length))

/** What is listed without a use, and what is used without being listed. */
function look({ dependencies = {}, devDependencies = {}, scripts = {} }, texts) {
  const listed = Object.keys({ ...dependencies, ...devDependencies })
  const imported = new Set(texts.flatMap(importsOf))
  const used = new Set([...imported, ...commandsOf(scripts)])
  // Expo, Jest and PostCSS are told the names of their parts in a file of settings.
  const isNamed = (name) =>
    texts.some((text) => text.includes(`'${name}'`) || text.includes(`'${name}/`))
  return {
    unused: listed.filter((name) => !used.has(name) && !isForTypes(name, used) && !isNamed(name)),
    missing: [...imported].filter((name) => !listed.includes(name)),
  }
}

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => /\.([cm]?js|tsx?|css)$/.test(file) && existsSync(join(root, file)))

for (const folder of ['desktop', 'mobile', 'shared', 'website']) {
  test(`${folder}/ uses each of its packages, and lists each one that it uses`, () => {
    const texts = files.filter((file) => file.startsWith(`${folder}/`)).map(read)
    const { unused, missing } = look(JSON.parse(read(`${folder}/package.json`)), texts)
    assert.deepEqual([...unused, ...missing].sort(), Object.keys(EXCEPTIONS[folder] ?? {}).sort())
  })
}

test('finds a package without a use, and one that is not listed', () => {
  const list = {
    dependencies: { one: '1', two: '1', '@a/three': '1' },
    devDependencies: { four: '1', typescript: '1', '@types/one': '1', '@types/five': '1' },
    scripts: { check: 'tsc --noEmit' },
  }
  const texts = [
    "import {\n  a,\n} from 'one/part'\nimport '@a/three/style.css'\nimport { b } from './two'",
    "const six = await import('six')\nimport fs from 'node:fs'\nimport { c } from '@shared/c'",
    "plugins: ['four']",
  ]
  assert.deepEqual(look(list, texts), { unused: ['two', '@types/five'], missing: ['six'] })
})
