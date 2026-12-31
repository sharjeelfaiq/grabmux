import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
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
  assert.deepEqual(parts('shared/src/api.ts'), [
    'repository',
    'shared',
    'desktop',
    'mobile',
    'website',
  ])
  assert.deepEqual(parts('shared/fonts/google-sans-latin.woff2'), [
    'repository',
    'shared',
    'desktop',
    'mobile',
    'website',
  ])
  assert.deepEqual(parts('desktop/build/icon.ico'), [
    'repository',
    'desktop',
    'installer',
    'website',
  ])
  assert.deepEqual(parts('desktop/src/renderer/src/app.tsx'), ['repository', 'shared', 'desktop'])
  assert.deepEqual(parts('mobile/src/app.tsx'), ['repository', 'shared', 'mobile'])
  assert.deepEqual(parts('website/a.ts'), ['repository', 'website'])
  assert.deepEqual(parts('website/src/components/what-it-saves.tsx'), [
    'repository',
    'shared',
    'website',
  ])
  assert.deepEqual(parts('docs/a.md'), ['repository'])
  assert.deepEqual(parts('desktop/winget/a.yaml'), ['repository', 'desktop', 'winget'])
  assert.deepEqual(parts('graphify-out/graph.json'), [])
  assert.deepEqual(wanted(cwd, first), Object.keys(PARTS))
})

// Otherwise a change there can break them, and nobody hears of it before the next change of shared/.
test('shared/ is tested with each change of a file that its tests and checks read', () => {
  const read = ['shared/tests', 'shared/scripts'].flatMap((folder) =>
    readdirSync(join(root, folder), { recursive: true })
      .filter((name) => name.endsWith('.ts'))
      .flatMap((name) => [
        ...readFileSync(join(root, folder, name), 'utf8').matchAll(
          /'(?:(?:\.\.\/)+)?((?:docs|desktop|mobile|website)\/[^']+|\w+\.(?:md|json))'/g,
        ),
      ])
      .map(([, path]) => path)
      .filter((path) => existsSync(join(root, path))),
  )
  assert.ok(read.includes('website/src/components/what-it-saves.tsx'))
  const isCovered = (path) =>
    PARTS.shared.some((part) => path === part || path.startsWith(`${part}/`))
  assert.deepEqual(
    [...new Set(read)].filter((path) => !isCovered(path)),
    [],
  )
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

  // The signing job is on main itself and names the commit of the tag.
  const other = git('rev-parse', 'HEAD')
  git('checkout', '-q', 'main')
  const named = (name) =>
    spawnSync('bash', [join(here, 'on-main.sh'), name], { cwd, encoding: 'utf8' }).status
  assert.equal(named('main~1'), 0)
  assert.equal(named(other), 1)
  assert.notEqual(named('0'.repeat(40)), 0)
})

test('only one job gets the key of the Android app, after the yes of the owner', () => {
  const folder = join(root, '.github/workflows')
  const withKey = readdirSync(folder).flatMap((file) => {
    const [, ...jobs] = readFileSync(join(folder, file), 'utf8').split(/^ {2}(?=[\w-]+:\n)/m)
    return jobs
      .filter((job) => /secrets\.ANDROID_KEY|secrets: inherit|toJSON\(secrets/.test(job))
      .map((job) => ({ file, job }))
  })
  assert.deepEqual(
    withKey.map(({ file, job }) => `${file} ${job.split(':')[0]}`),
    ['android-release.yml sign'],
  )
  const { job } = withKey[0]
  assert.match(job, /^ {4}environment: release$/m)
  assert.match(job, /ref: main/)
  assert.match(job, /on-main\.sh "\$GITHUB_SHA"/)
  // Nothing that comes from the tag or from npm runs beside the key.
  assert.doesNotMatch(job, /npm |node |setup-/)
})

const workflows = readdirSync(join(root, '.github/workflows')).map((name) => ({
  name,
  text: readFileSync(join(root, '.github/workflows', name), 'utf8'),
}))

test('every action is fixed to one commit, with its version beside it', () => {
  for (const { name, text } of workflows) {
    for (const [line, used] of text.matchAll(/^.*\buses: (.*)$/gm)) {
      if (used.startsWith('./')) continue
      assert.match(line, /@[0-9a-f]{40} # v\d+\.\d+\.\d+$/, `${name}: ${line.trim()}`)
    }
  }
  // Without this, nobody would renew them.
  assert.match(readFileSync(join(root, '.github/dependabot.yml'), 'utf8'), /github-actions/)
})

test('texts from outside are never a part of a command', () => {
  // Lists of this repository, and what a step of ours has worked out.
  const own = /^(matrix\.(abi|file|part)|needs\.\w+\.result|hashFiles\(.*)$/
  for (const { name, text } of workflows) {
    const lines = text.split('\n')
    lines.forEach((line, at) => {
      const start = /^(\s*(?:- )?)(run|script): ?(.*)$/.exec(line)
      if (!start) return
      const deep = start[1].length
      const end = lines.findIndex((next, i) => i > at && next.trim() && next.search(/\S/) <= deep)
      const command = [start[3], ...lines.slice(at + 1, end < 0 ? undefined : end)].join('\n')
      for (const [, value] of command.matchAll(/\$\{\{\s*(.*?)\s*\}\}/g)) {
        assert.match(value, own, `${name}: ${value}`)
      }
    })
  }
})

test('nobody switched off that Dependabot waits some days with a new version', () => {
  const text = readFileSync(join(root, '.github/dependabot.yml'), 'utf8')
  assert.doesNotMatch(
    text,
    /(?:default|semver-\w+)-days: *[0-2]\b|cooldown: *(?:false|null|\{ *\})/,
  )
})

test('both releases look whether their commit is on main', () => {
  for (const name of ['release.yml', 'android-release.yml']) {
    const text = readFileSync(join(root, '.github/workflows', name), 'utf8')
    assert.match(text, /run: bash \.github\/scripts\/on-main\.sh/)
  }
})
