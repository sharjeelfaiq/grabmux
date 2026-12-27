// The quick checks before a commit, one after the other.
//   npm run check                  the folders that changed since the branch left main
//   npm run check -- website       only what is named
//   npm run check -- all           everything
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { touchedParts } from '../.github/scripts/parts.mjs'
import { FOLDERS, isInstalled, namesFrom, npm, root, stop } from './folders.mjs'

const QUICK = ['typecheck', 'lint', 'format:check', 'test']
/** The tests of the Windows app start programs and use folders as only Windows has them. */
const ONLY_ON_WINDOWS = 'desktop: test'
/** What each folder runs with npm, and what takes longer. GitHub runs both for every push. */
export const CHECKS = {
  shared: { quick: QUICK, long: [] },
  desktop: { quick: QUICK, long: ['test:engine', 'test:window', 'test:packaged'] },
  mobile: { quick: QUICK, long: [] },
  // Its pages take facts and pictures from the apps, and the versions from GitHub.
  website: { quick: ['prepare-files', ...QUICK], long: ['build', 'test:pages'] },
}

/** The commit where this branch left main, or null without one. */
function startOfBranch() {
  for (const main of ['origin/main', 'main']) {
    const { status, stdout } = spawnSync('git', ['merge-base', main, 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    })
    if (status === 0) return stdout.trim()
  }
  return null
}

/** The names to check. "repository" stands for the documents and the scripts at the top. */
function chosenFrom(args) {
  const all = [...FOLDERS, 'repository']
  const named = namesFrom(args, [...all, 'all'])
  if (named.includes('all')) return all
  if (named.length > 0) return named
  const base = startOfBranch()
  if (!base) return all
  const touched = touchedParts(root, base)
  return all.filter((name) => touched.includes(name))
}

function node(...args) {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: 'utf8',
  })
  return { isDone: status === 0, output: `${stdout}${stderr}` }
}

function main() {
  const chosen = chosenFrom(process.argv.slice(2))
  if (chosen.length === 0) {
    console.log(
      'Nothing has changed since this branch left main. "npm run check -- all" checks everything.',
    )
    return
  }
  const isCode = chosen.some((name) => ['shared', 'desktop', 'mobile'].includes(name))
  // The documents need its Prettier too.
  const usesShared = isCode || chosen.includes('repository')
  const needed = FOLDERS.filter(
    (name) => chosen.includes(name) || (name === 'shared' && usesShared),
  )
  const missing = needed.filter((folder) => !isInstalled(folder))
  if (missing.length > 0) stop(`Run this first: npm run setup -- ${missing.join(' ')}`)

  console.log(`Checking ${chosen.join(', ')}. Each part takes up to a few minutes.\n`)
  const failed = []
  const run = (name, step, work) => {
    const start = Date.now()
    const { isDone, output } = work()
    const seconds = Math.round((Date.now() - start) / 1000)
    console.log(`${isDone ? 'passed' : 'FAILED'}  ${name}: ${step} (${seconds} s)`)
    if (isDone) return
    failed.push(`${name}: ${step}`)
    console.log(`\n${output.trim().split('\n').slice(-60).join('\n')}\n`)
  }
  for (const name of FOLDERS.filter((name) => chosen.includes(name))) {
    for (const step of CHECKS[name].quick) {
      if (`${name}: ${step}` !== ONLY_ON_WINDOWS || process.platform === 'win32') {
        run(name, step, () => npm(name, ['run', step], true))
      } else console.log(`left out  ${name}: ${step} (it needs Windows, and GitHub runs it there)`)
    }
  }
  // Looks at the code of both apps and of shared/ at once.
  if (isCode) run('code', 'limits', () => npm('shared', ['run', 'check-code'], true))
  if (chosen.includes('repository')) {
    const prettier = path.join(root, 'shared/node_modules/prettier/bin/prettier.cjs')
    const files = ['*.md', 'package.json', 'docs', '.github', 'scripts']
    const tests = ['.github/scripts/*.test.mjs', 'scripts/*.test.mjs']
    run('documents', 'format', () => node(prettier, '--check', ...files))
    run('scripts', 'tests', () => node('--test', ...tests))
  }

  console.log(failed.length === 0 ? '\nEverything passed.' : `\nFailed:\n  ${failed.join('\n  ')}`)
  const longer = chosen
    .filter((name) => CHECKS[name]?.long.length)
    .map((name) => `${name}: ${CHECKS[name].long.map((step) => `npm run ${step}`).join(', ')}`)
  if (chosen.includes('mobile'))
    longer.push('mobile: builds the app and tries it on virtual phones')
  if (longer.length > 0) {
    console.log(
      `\nGitHub runs these after a push, because they take longer:\n  ${longer.join('\n  ')}`,
    )
  }
  if (failed.length > 0) process.exitCode = 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main()
