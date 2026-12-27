// What setup.mjs, start.mjs and check.mjs share. It has to run in old versions of Node too, so that
// setup.mjs can say that Node is too old.
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
export const FOLDERS = ['shared', 'desktop', 'mobile', 'website']

/** Says what is wrong and stops, without the lines of an error that help nobody. */
export function stop(text) {
  console.error(`\n${text}`)
  process.exit(1)
}

/** The names behind "--". Others than these are refused. */
export function namesFrom(args, allowed) {
  const unknown = args.filter((name) => !allowed.includes(name))
  if (unknown.length > 0) {
    stop(`There is no "${unknown.join('", "')}". Choose from: ${allowed.join(', ')}.`)
  }
  return allowed.filter((name) => args.includes(name))
}

export const isInstalled = (folder) => existsSync(path.join(root, folder, 'node_modules'))

/** Runs npm in a folder. Without `isQuiet`, its lines appear at once. */
export function npm(folder, args, isQuiet = false) {
  // npm says where it is. Its own file is started, because Windows starts no .cmd file directly.
  const own = process.env.npm_execpath
  const [program, first] = own ? [process.execPath, [own]] : ['npm', []]
  const { status, stdout, stderr, error } = spawnSync(program, [...first, ...args], {
    cwd: path.join(root, folder),
    stdio: isQuiet ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    shell: !own && process.platform === 'win32',
    encoding: 'utf8',
    maxBuffer: 64e6,
  })
  return { isDone: status === 0, output: `${stdout || ''}${stderr || ''}${error || ''}` }
}
