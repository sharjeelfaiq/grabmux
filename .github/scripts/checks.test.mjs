import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { problems } from './all-passed.mjs'
import { changedParts, PARTS } from './parts.mjs'

const here = import.meta.dirname
const root = join(here, '../..')
const folders = []
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })))

/** A small repository with one file for each name. */
function repository(...names) {
  const cwd = mkdtempSync(join(tmpdir(), 'grabmux-checks-'))
  folders.push(cwd)
  const git = (...args) =>
    execFileSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@b.c', ...args], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  const commit = (...names) => {
    for (const name of names) {
      mkdirSync(dirname(join(cwd, name)), { recursive: true })
      writeFileSync(join(cwd, name), String(Math.random()))
    }
    git('add', '-A')
    git('-c', 'commit.gpgsign=false', 'commit', '-qm', 'x')
    return git('rev-parse', 'HEAD')
  }
  git('init', '-q', '-b', 'main')
  return { cwd, git, commit, first: commit(...names) }
}
const wanted = (cwd, base) =>
  changedParts(cwd, base)
    .filter(({ isChanged }) => isChanged)
    .map(({ name }) => name)

test('each change is tested where it matters', () => {
  const { cwd, commit, first } = repository('README.md')
  const parts = (...names) => {
    const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8' }).trim()
    commit(...names)
    return wanted(cwd, base)
  }
  assert.deepEqual(parts('shared/src/api.ts'), ['shared', 'desktop', 'mobile', 'website'])
  assert.deepEqual(parts('desktop/build/icon.ico'), ['desktop', 'installer', 'website'])
  assert.deepEqual(parts('desktop/src/renderer/src/app.tsx'), ['desktop'])
  assert.deepEqual(parts('mobile/src/app.tsx'), ['mobile'])
  assert.deepEqual(parts('website/a.ts'), ['website'])
  assert.deepEqual(parts('docs/a.md'), ['repository'])
  assert.deepEqual(parts('desktop/winget/a.yaml'), ['desktop', 'winget'])
  assert.deepEqual(parts('graphify-out/graph.json'), [])
  assert.deepEqual(wanted(cwd, first), Object.keys(PARTS))
})

test('without a known commit everything is tested', () => {
  const { cwd } = repository('a')
  assert.deepEqual(wanted(cwd, ''), Object.keys(PARTS))
  assert.deepEqual(wanted(cwd, '0'.repeat(40)), Object.keys(PARTS))
})

test('the key of a part changes only with its own files', () => {
  const { cwd, commit } = repository('shared/a.ts', 'website/a.ts')
  const keys = () => Object.fromEntries(changedParts(cwd, '').map(({ name, key }) => [name, key]))
  const before = keys()
  commit('website/a.ts')
  const later = keys()
  assert.equal(later.desktop, before.desktop)
  assert.notEqual(later.website, before.website)
})

test('every folder of the repository belongs to a part', () => {
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' })
  const folders = git('ls-tree', '-d', '--name-only', 'HEAD').trim().split('\n')
  const tested = Object.values(PARTS).flat()
  assert.deepEqual(
    folders.filter((name) => !tested.includes(name)),
    // Notes about the code that no program reads.
    ['.codegraph', 'graphify-out'].filter((name) => folders.includes(name)),
  )
})

const passed = (name, result = 'success') => {
  const parts = Object.keys(PARTS)
  const outputs = Object.fromEntries(parts.map((part) => [part, String(part === name)]))
  const results = parts.map((part) => [part, { result: part === name ? result : 'skipped' }])
  return { changed: { result: 'success', outputs }, ...Object.fromEntries(results) }
}

test('skipped parts do not block, failed and stopped ones do', () => {
  assert.deepEqual(problems(passed('desktop')), [])
  assert.deepEqual(problems(passed('')), [])
  assert.deepEqual(problems(passed('desktop', 'failure')), ['desktop: failure'])
  assert.deepEqual(problems(passed('mobile', 'cancelled')), ['mobile: cancelled'])
  // Its part changed, so it should have run.
  assert.deepEqual(problems(passed('mobile', 'skipped')), ['mobile: skipped'])
})

test('nothing passes when the changed parts are not known', () => {
  const needs = { ...passed(''), changed: { result: 'failure', outputs: {} } }
  assert.deepEqual(problems(needs), ['Finding the changed parts: failure'])
  assert.equal(problems({ changed: { result: 'success', outputs: {} } }).length > 0, true)
})

test('the workflow has a job for every part and waits for each', () => {
  const text = readFileSync(join(root, '.github/workflows/all-checks.yml'), 'utf8')
  const [, list = ''] = /name: \$\{\{.*\n\s+needs: \[([^\]]+)\]/.exec(text) ?? []
  const needs = list
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  assert.deepEqual(needs.sort(), ['changed', ...Object.keys(PARTS)].sort())
  for (const name of Object.keys(PARTS)) {
    assert.match(text, new RegExp(`needs\\.changed\\.outputs\\.${name} == 'true'`))
    assert.match(text, new RegExp(`outputs\\.${name}-key`))
  }
})

test('a release comes only from main', { skip: process.platform === 'win32' }, () => {
  const { cwd, git, commit } = repository('a')
  git('remote', 'add', 'origin', cwd)
  const run = () => spawnSync('bash', [join(here, 'on-main.sh')], { cwd, encoding: 'utf8' })
  assert.equal(run().status, 0)
  commit('b')
  git('checkout', '-q', 'HEAD~1')
  assert.equal(run().status, 0)
  git('checkout', '-q', '-b', 'other')
  commit('c')
  const { status, stdout } = run()
  assert.equal(status, 1)
  assert.match(stdout, /is not on main/)
})

test('both releases look whether their commit is on main', () => {
  for (const name of ['release.yml', 'android-release.yml']) {
    const text = readFileSync(join(root, '.github/workflows', name), 'utf8')
    assert.match(text, /run: bash \.github\/scripts\/on-main\.sh/)
  }
})
