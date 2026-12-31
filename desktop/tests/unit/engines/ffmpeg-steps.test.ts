import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { assertAllListed, stepsOf } from '../../../scripts/ffmpeg-steps'
import { findMutagen } from '../../../scripts/mutagen-source'
import { cratesIn } from '../../../scripts/rust-packages'

const START = 'SCRIPT_REPO="https://example.org/a.git"\nSCRIPT_COMMIT="1"\n'
const SECOND = 'SCRIPT_REPO2="https://example.org/b.git"\nSCRIPT_COMMIT2="2"\n'
const read = (step: string, start = START) =>
  stepsOf('a.sh', `${start}\nffbuild_dockerdl() {\n    ${step}\n}\n`, false)

it.each([
  'default_dl headers',
  String.raw`echo "git-mini-clone \"$SCRIPT_REPO2\" \"$SCRIPT_COMMIT2\" loader"`,
  String.raw`echo "git clone --filter=blob:none \"$SCRIPT_REPO\" . && git checkout \"$SCRIPT_COMMIT\""`,
  String.raw`echo "cd a && retry-tool sh -c \"rm -rf b && git clone '$SCRIPT_REPO2' b\" && git -C b checkout \"$SCRIPT_COMMIT2\" && rm -rf b/.git"`,
  `echo "retry-tool sh -c \\"rm -rf a && svn checkout '\${SCRIPT_REPO}@\${SCRIPT_REV}' a\\" && cd a"`,
])('knows a step that fetches only what the script names: %s', (step) => {
  expect(read(step, START + SECOND)).toEqual({ dependencies: false, wraps: [], without: [] })
})

it('reads which other projects a step fetches', () => {
  const update = 'git submodule update --init --recursive --depth 1'
  expect(read(`echo "${update}"`).submodules).toEqual([])
  expect(read(`echo "${update} lib/a third_party/b"`).submodules).toEqual([
    'lib/a',
    'third_party/b',
  ])
  expect(read('echo "meson subprojects download intl"').wraps).toEqual(['intl'])
  expect(read('echo "./utils/git-sync-deps || exit $?"').dependencies).toBe(true)
  expect(read('echo "rm -rf .git Big"').without).toEqual(['Big'])
})

it.each([
  'echo "git clone https://github.com/other/lib.git third_party/lib"',
  String.raw`echo "git-mini-clone \"https://github.com/other/lib.git\" abc lib"`,
  String.raw`echo "git clone --recurse-submodules \"$SCRIPT_REPO\" . && wget https://example.org/data.tar.gz"`,
  String.raw`echo "git clone \"$SCRIPT_REPO\" . && wget https://example.org/data.tar.gz"`,
  // This address is nowhere in the script.
  String.raw`echo "git-mini-clone \"$SCRIPT_REPO2\" \"$SCRIPT_COMMIT2\" lib"`,
  'echo "git submodule update --init && ./fetch-more.sh"',
  'cat more.txt',
  // Only a library with a list of its packages may do this.
  `echo 'mkdir .cargo && CARGO_HOME="$(mktemp -d)" cargo vendor --versioned-dirs > .cargo/config.toml'`,
])('stops at a step that fetches something else: %s', (step) => {
  expect(() => read(step)).toThrow('a.sh fetches something in a new way')
})

it('stops when it cannot find the steps, or the build fetches something later', () => {
  const steps = (text: string) => () => stepsOf('a.sh', START + text, false)
  expect(steps('ffbuild_dockerdl()\n{\n    default_dl .\n}\n')).toThrow('in a new way')
  const build = (command: string) => steps(`ffbuild_dockerbuild() {\n    ${command}\n}\n`)
  expect(build('wget https://example.org/data.tar.gz')).toThrow('in a new way')
  expect(build('cargo update')).toThrow('in a new way')
  expect(build('cargo update cc')).not.toThrow()
})

it('stops when a Cargo.lock cannot be read', () => {
  expect(() => cratesIn('version = 4\n')).toThrow('Cargo.lock names no packages')
  expect(() => cratesIn('[[package]]\nname = "a"\nsource = "b"\n')).toThrow('an unknown entry')
})

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'grabmux-steps-'))
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(folder, { recursive: true, force: true })
})

it('stops at a script that is on, but not in the list of libraries', async () => {
  const write = (part: string, source: string, enabled: string[]) => {
    mkdirSync(dirname(join(folder, part)), { recursive: true })
    const body = enabled.map((line) => `    ${line}\n`).join('')
    writeFileSync(join(folder, part), `${source}\nffbuild_enabled() {\n${body}}\n`)
  }
  write('a.sh', START, ['return 0'])
  write('fonts/a-again.sh', START, ['return 0'])
  write('linux.sh', SECOND, ['[[ $TARGET != linux* ]] && return -1', 'return 0'])
  write('gpl.sh', SECOND, ['[[ $VARIANT == lgpl* ]] && return -1', 'return 0'])
  write('off.sh', SECOND, ['(( $(ffbuild_ffver) >= 800 )) || return -1', 'return -1'])
  write('nothing.sh', 'SCRIPT_SKIP="1"', ['return 0'])
  await expect(assertAllListed(folder, ['a.sh'])).resolves.toBeUndefined()
  const inside = ['if [[ $TARGET == win32 ]]; then', '    return -1', 'fi', 'return 0']
  write('fonts/new.sh', START + SECOND, inside)
  write('sometimes.sh', SECOND, ['[[ $TARGET == win64 ]] && return 0', 'return -1'])
  await expect(assertAllListed(folder, ['a.sh'])).rejects.toThrow(
    /: fonts\/new\.sh, sometimes\.sh$/,
  )
})

it('finds the source code of the mutagen inside yt-dlp', async () => {
  const [wheel, source] = ['a'.repeat(64), 'b'.repeat(64)]
  const url = 'https://example.org/mutagen-1.2.3.tar.gz'
  const answer = (version: string) =>
    vi.stubGlobal('fetch', async (address: string) => {
      expect(address).toContain('/yt-dlp/yt-dlp/2027.01.01/')
      const lock = `[[package]]\nname = "idna"\nsdist = { url = "x" }\n\n[[package]]\nname = "mutagen"\nversion = "1.2.3"\nsdist = { url = "${url}", hash = "sha256:${source}", size = 1 }\n`
      const list = `idna==1 \\\n    --hash=sha256:1\nmutagen==${version} \\\n    --hash=sha256:${wheel} \\\n    --hash=sha256:${source}\n    # via yt-dlp\n`
      return new Response(address.endsWith('uv.lock') ? lock : list)
    })
  answer('1.2.3')
  expect(await findMutagen('2027.01.01')).toEqual({ version: '1.2.3', url, sum: source })
  answer('1.2.4')
  await expect(findMutagen('2027.01.01')).rejects.toThrow('two versions of mutagen')
})
