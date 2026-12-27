import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { CHECKS } from './check.mjs'
import { FOLDERS, root } from './folders.mjs'

const packageOf = (folder) =>
  JSON.parse(readFileSync(path.join(root, folder, 'package.json'), 'utf8'))
const top = packageOf('.')

const folders = []
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })))

/** The scripts in an empty repository, so that nothing is installed or started here. */
function copied(change = (settings) => settings) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'grabmux-scripts-'))
  folders.push(cwd)
  for (const folder of ['scripts', '.github/scripts']) {
    mkdirSync(path.join(cwd, folder), { recursive: true })
    for (const name of readdirSync(path.join(root, folder))) {
      copyFileSync(path.join(root, folder, name), path.join(cwd, folder, name))
    }
  }
  writeFileSync(path.join(cwd, 'package.json'), JSON.stringify(change(structuredClone(top))))
  const git = (...args) =>
    spawnSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@b.c', ...args], { cwd })
  git('init', '-q', '-b', 'main')
  git('add', '-A')
  git('-c', 'commit.gpgsign=false', 'commit', '-qm', 'x')
  const run = (script, ...args) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [`scripts/${script}`, ...args], {
      cwd,
      encoding: 'utf8',
    })
    return { status, text: `${stdout}${stderr}` }
  }
  return { cwd, run }
}

test('the top has commands only, for the same Node as the folders', () => {
  for (const kind of ['dependencies', 'devDependencies', 'workspaces']) {
    assert.equal(top[kind], undefined)
  }
  for (const folder of FOLDERS) assert.deepEqual(packageOf(folder).engines, top.engines)
})

test('every command that check.mjs and start.mjs run is there', () => {
  for (const [folder, { quick, long }] of Object.entries(CHECKS)) {
    const { scripts } = packageOf(folder)
    for (const name of [...quick, ...long]) assert.ok(scripts[name], `${folder}: ${name}`)
  }
  assert.ok(packageOf('shared').scripts['check-code'])
  for (const name of ['engines', 'dev']) assert.ok(packageOf('desktop').scripts[name])
  assert.ok(packageOf('mobile').scripts.preview)
  assert.ok(packageOf('website').scripts.dev)
})

test('setup says in plain words that Node is too old, and which names there are', () => {
  const future = copied((settings) => ({ ...settings, engines: { node: '>=99.1.0' } }))
  const old = future.run('setup.mjs')
  assert.equal(old.status, 1)
  assert.match(old.text, /Grabmux needs Node\.js 99\.1 or newer, and this is \d+/)
  const wrong = copied().run('setup.mjs', 'web')
  assert.equal(wrong.status, 1)
  assert.match(wrong.text, /There is no "web"\. Choose from: shared, desktop, mobile, website\./)
})

test('check looks only at what changed, also before a commit', () => {
  const { cwd, run } = copied()
  const nothing = run('check.mjs')
  assert.equal(nothing.status, 0)
  assert.match(nothing.text, /Nothing has changed/)
  const change = (name) => {
    mkdirSync(path.dirname(path.join(cwd, name)), { recursive: true })
    writeFileSync(path.join(cwd, name), 'x')
  }
  change('website/public/a.txt')
  assert.match(run('check.mjs').text, /Run this first: npm run setup -- website\n/)
  // The tests of shared/ compare the pages with the list of functions.
  change('website/src/a.ts')
  assert.match(run('check.mjs').text, /Run this first: npm run setup -- shared website\n/)
  // It is in both apps and in the website.
  change('shared/src/a.ts')
  assert.match(run('check.mjs').text, /npm run setup -- shared desktop mobile website\n/)
})

test('start says what is missing', () => {
  assert.match(
    copied().run('start.mjs', 'website').text,
    /Run this first: npm run setup -- website/,
  )
})
