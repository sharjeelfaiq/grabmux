import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Library } from '../../../scripts/ffmpeg-libraries'
import { tar } from '../../../scripts/ffmpeg-sources'
import { collectLibrarySources } from '../../../scripts/release-libraries'

// Each test starts git dozens of times, which takes long on a busy computer.
vi.setConfig({ testTimeout: 60_000 })
let folder: string
/** What the servers would answer. Nothing here goes into the network. */
let answers: Map<string, Buffer | string>

const write = (file: string, text: string) => {
  mkdirSync(dirname(join(folder, file)), { recursive: true })
  writeFileSync(join(folder, file), text)
}
const git = (project: string, ...args: string[]) =>
  execFileSync('git', ['-C', join(folder, project), ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()

/** Makes a project with these files, and gives its address and commit. */
function makeProject(name: string, files: Record<string, string>, links: [string, string][] = []) {
  for (const [file, text] of Object.entries(files)) write(`${name}/${file}`, text)
  git(name, 'init', '-q')
  git(name, 'config', 'core.autocrlf', 'false')
  git(name, 'config', 'uploadpack.allowFilter', 'true')
  git(name, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
  git(name, 'add', '.')
  for (const [path, commit] of links) {
    git(name, 'update-index', '--add', '--cacheinfo', `160000,${commit},${path}`)
  }
  const who = ['-c', 'user.name=Test', '-c', 'user.email=test@example.org']
  git(name, ...who, '-c', 'commit.gpgsign=false', 'commit', '-qm', 'First')
  return { url: pathToFileURL(join(folder, name)).href, commit: git(name, 'rev-parse', 'HEAD') }
}

const pack = (path: string) =>
  execFileSync(tar, ['-czf', '-', '-C', dirname(join(folder, path)), path.split('/').pop()!])
const sumOf = (data: Buffer) => createHash('sha256').update(data).digest('hex')

interface Script {
  source: { url: string; commit: string }
  steps?: string[]
  more?: string
}
function collect(scripts: Record<string, Script>, libraries: Partial<Library>[]) {
  for (const [part, { source, steps, more = '' }] of Object.entries(scripts)) {
    const fetched = steps?.map((step) => `    echo "${step}"\n`).join('')
    const body = steps ? `ffbuild_dockerdl() {\n    default_dl .\n${fetched}}\n` : ''
    const start = `SCRIPT_REPO="${source.url}"\nSCRIPT_COMMIT="${source.commit}"\n`
    write(`build/scripts.d/${part}`, `${start}${more}\n${body}`)
  }
  rmSync(join(folder, 'out'), { recursive: true, force: true })
  mkdirSync(join(folder, 'out'))
  const all = libraries.map((one) => ({ licence: 'MIT', files: [], ...one })) as Library[]
  const build = { url: 'https://example.org/scripts.tar.gz', archive: pack('build') }
  return collectLibrarySources(join(folder, 'out'), 'libs', build, all)
}

/** Unpacks what was made, and reads files out of the archives in it. */
function open() {
  execFileSync(tar, ['-xf', 'libs-source.tar'], { cwd: join(folder, 'out') })
  const inside = join(folder, 'out', 'libs')
  return {
    list: readFileSync(join(folder, 'out', 'libs.txt'), 'utf8'),
    names: (file: string) =>
      execFileSync(tar, ['-tf', file], { cwd: inside, encoding: 'utf8' }).split(/\r?\n/),
    read: (file: string, path: string) =>
      execFileSync(tar, ['-xOf', file, path], { cwd: inside, encoding: 'utf8' }),
  }
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-libraries-'))
  answers = new Map()
  vi.spyOn(console, 'log').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (url: string) => {
    const answer = answers.get(url)
    return new Response(answer === undefined ? null : new Uint8Array(Buffer.from(answer)), {
      status: answer === undefined ? 404 : 200,
    })
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  rmSync(folder, { recursive: true, force: true, maxRetries: 5 })
})

it('packs every file of the exact commit, and the projects inside it', async () => {
  const deep = makeProject('deep', { 'deep.c': 'deep' })
  const middle = makeProject(
    'middle',
    { COPYING: 'free', '.gitmodules': '[submodule "d"]\n\tpath = lib/deep\n\turl = ../deep\n' },
    [['lib/deep', deep.commit]],
  )
  const main = makeProject(
    'main',
    {
      '.gitattributes': 'tests export-ignore\n*.c text eol=crlf\n',
      'tests/a.c': 'one\ntwo\n',
      '.gitmodules': `[submodule "m"]\n\tpath = 3rd/middle\n\turl = ${middle.url}\n[submodule "x"]\n\tpath = x\n\turl = ../nowhere\n`,
    },
    [
      ['3rd/middle', middle.commit],
      ['x', deep.commit],
    ],
  )
  await collect(
    { 'a.sh': { source: main, steps: ['git submodule update --init --depth 1 3rd/middle'] } },
    [
      { name: 'Main', part: 'a.sh' },
      { name: 'Middle', part: 'a.sh', inside: '3rd/middle' },
    ],
  )
  const { list, read } = open()
  const label = /(\S+-main-\w+)\.tar\.gz/.exec(list)![1]!
  expect(label).toContain(main.commit)
  expect(read(`${label}.tar.gz`, `${label}/tests/a.c`)).toBe('one\ntwo\n')
  expect(list).toContain(`Main (MIT)\n  ${main.url} ${main.commit}\n`)
  expect(list).toContain(
    `Middle (MIT)\n  ${middle.url} ${middle.commit}\n  belongs in 3rd/middle of Main\n`,
  )
  expect(list).toContain('3rd/middle/lib/deep, inside Main (its files name their licence)')
  expect(list).not.toContain('nowhere')
})

it('fetches the same project only once', async () => {
  const shared = makeProject('shared', { 'a.h': 'a', 'Big/b.bin': 'b' })
  const other = makeProject('other', {
    DEPS: `vars = {\n  'git': '${shared.url.replace('/shared', '')}',\n  'rev': '${shared.commit}',\n}\ndeps = {\n  'third_party/shared': Var('git') + '/shared.git@' +\n      Var('rev'),\n}\n`,
  })
  await collect(
    {
      'a.sh': { source: shared, steps: ['rm -rf .git Big'] },
      'b.sh': { source: other, steps: ['./utils/git-sync-deps || exit $?'] },
    },
    [
      { name: 'Shared', part: 'a.sh' },
      { name: 'Other', part: 'b.sh' },
      { name: 'Again', part: 'b.sh', sourceFolder: 'third_party/shared' },
    ],
  )
  const { list, names } = open()
  // Only one of the two scripts deletes the folder, so it stays.
  expect(list).toContain('Shared (MIT)\nAgain (MIT)\n')
  expect(list).toContain('  belongs in third_party/shared of Other\n')
  expect(names(/\S+-shared-\w+\.tar\.gz/.exec(list)![0]).join()).toContain('Big/b.bin')
  expect(list.match(/-shared-\w+\.tar\.gz/g)).toHaveLength(1)
})

it('leaves out a folder that the build deletes', async () => {
  const source = makeProject('amf', { 'a.h': 'a', 'Big/b.bin': 'b' })
  await collect({ 'a.sh': { source, steps: ['rm -rf .git Big'] } }, [{ name: 'A', part: 'a.sh' }])
  const { list, names } = open()
  const files = names(/\S+\.tar\.gz/.exec(list.split('A (MIT)')[1]!)![0]).join()
  expect(files).toContain('a.h')
  expect(files).not.toContain('Big')
  expect(list).toContain('without Big, which the build deletes')
})

it('brings packages of Rust, finished archives and files from Subversion', async () => {
  write('crate/thing-1.0.0/Cargo.toml', 'license = "MIT OR Apache-2.0"\n')
  const crate = pack('crate/thing-1.0.0')
  answers.set('https://static.crates.io/crates/thing/thing-1.0.0.crate', crate)
  answers.set('https://example.org/1.tar.gz', 'an archive')
  const svn = 'https://svn.example.org/trunk/lame'
  answers.set(
    `${svn}/?p=7`,
    '<li><a href="../?p=7">..</a></li><li><a href="src/?p=7">src/</a></li>',
  )
  answers.set(`${svn}/src/?p=7`, '<li><a href="a%20b.c?p=7">a b.c</a></li>')
  answers.set(`${svn}/src/a%20b.c?p=7`, 'code')
  const lock = `[[package]]\nname = "own"\nversion = "1.0.0"\n\n[[package]]\nname = "thing"\nversion = "1.0.0"\nsource = "registry"\nchecksum = "${sumOf(crate)}"\n`
  const wrap = `[wrap-file]\nsource_url = https://example.org/1.tar.gz\nsource_filename = intl-1.tar.gz\ndirectory = intl-1\nsource_hash = ${sumOf(Buffer.from('an archive'))}\n`
  const rust = makeProject('rust', { 'Cargo.lock': lock, 'subprojects/intl.wrap': wrap })
  const scripts = {
    'a.sh': { source: rust, steps: ['meson subprojects download intl'] },
    'b.sh': { source: { url: svn, commit: '7' } },
  }
  await collect(scripts, [
    { name: 'Rust', part: 'a.sh', crates: true },
    { name: 'Intl', part: 'a.sh', wrap: 'intl' },
    { name: 'LAME', part: 'b.sh' },
  ])
  const { list, names, read } = open()
  expect(list).toContain('Rust package thing 1.0.0 (MIT OR Apache-2.0)')
  expect(list).not.toContain('own 1.0.0')
  expect(names('crates/thing-1.0.0.crate').join()).toContain('Cargo.toml')
  expect(list).toContain('Intl (MIT)\n  https://example.org/1.tar.gz SHA-256')
  expect(list).toContain('  belongs in subprojects/intl-1 of Rust\n  intl-1.tar.gz\n')
  expect(read('lame-7.tar.gz', 'lame-7/src/a b.c')).toBe('code')
})

it('stops when something cannot be fetched, or a script fetches in a new way', async () => {
  const wait = globalThis.setTimeout
  vi.stubGlobal('setTimeout', (work: () => void) => wait(work, 0))
  const source = makeProject('main', { 'a.c': 'a' })
  const library = [{ name: 'Main', part: 'a.sh' }]
  const lost = { url: source.url, commit: '1'.repeat(40) }
  await expect(collect({ 'a.sh': { source: lost } }, library)).rejects.toThrow('1111')
  const steps = ['wget https://example.org/more.zip']
  await expect(collect({ 'a.sh': { source, steps } }, library)).rejects.toThrow(
    'a.sh fetches something in a new way',
  )
  await expect(
    collect({ 'a.sh': { source } }, [...library, { name: 'Lost', part: 'a.sh', inside: 'lost' }]),
  ).rejects.toThrow('No source code for: Lost')
  await expect(collect({ 'a.sh': { source }, 'b.sh': { source: lost } }, library)).rejects.toThrow(
    'Not in ffmpeg-libraries.json, but in this FFmpeg: b.sh',
  )
})

it.each([
  ["deps = {\n  'a/b': Var('git') + '/b.git@' + Var('rev'),\n}\n", 'DEPS has an unknown entry'],
  ["deps = {\n  'a/b': {\n    'url': 'https://example.org/b.git',\n  },\n}\n", 'DEPS has an'],
  ['nothing', 'DEPS names no projects'],
])('stops at a file DEPS that it cannot read', async (text, message) => {
  const source = makeProject('main', { DEPS: text })
  const script = { source, steps: ['./utils/git-sync-deps || exit $?'] }
  await expect(collect({ 'a.sh': script }, [{ name: 'Main', part: 'a.sh' }])).rejects.toThrow(
    message,
  )
})
