// Reads in the build scripts of the FFmpeg for Windows what they fetch. It stops at everything that nobody has looked at
// yet, so that no source code is missing unnoticed.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** What the scripts fetch, but this build does not use. The list of a release says so. */
export const LEFT_OUT = [
  {
    part: '25-openssl.sh',
    step: 'git submodule update --init --recursive --depth=1',
    why: 'OpenSSL: the projects in its submodules. They are only for its tests, and the build switches those off.',
  },
  {
    part: '50-libopus.sh',
    step: './autogen.sh',
    why: 'Opus: opus_data, the numbers for DRED, deep PLC and OSCE. The build does not switch these on.',
  },
]

/** Scripts that run for this FFmpeg, but nothing of them gets into it. */
const NOT_USED = [
  // Only Rubber Band uses FFTW, and the LGPL build has no Rubber Band.
  '25-fftw3.sh',
]

/** Whole commands that fetch nothing, or only what SCRIPT_REPO and SCRIPT_COMMIT name. */
const PLAIN_COMMANDS = [
  /^git clone(?: --filter=blob:none)? (["'])\$SCRIPT_(?:REPO|MIRROR)\d*\1 [\w.]+$/,
  /^git-mini-clone "\$SCRIPT_REPO(\d*)" "\$SCRIPT_COMMIT\1" [\w.-]+$/,
  /^svn checkout '\$\{SCRIPT_REPO\}@\$\{SCRIPT_REV\}' \w+$/,
  /^git(?: -C \w+)? checkout "\$SCRIPT_COMMIT\d*"$/,
  /^git fetch --unshallow(?: --filter=blob:none)?$/,
  /^cd \w+$/,
  /^rm -rf [\w./-]+$/,
  /^mkdir \.cargo$/,
  /^autoreconf -i$/,
]
const SUBMODULES = /^git submodule update(?: --[\w-]+(?:=[\w:]+)?| \d+)*((?: \w[\w./-]*)*)$/
const VENDOR = 'CARGO_HOME="$(mktemp -d)" cargo vendor --versioned-dirs > .cargo/config.toml'
/** A build may do this too. `cc` only helps to build, and docs/licences.md tells about it. */
const FETCHES_LATER =
  /\b(?:wget|curl -|git clone|git-mini-clone|svn checkout|cargo update(?! cc$))/m

interface Steps {
  /** All of them if the list is empty. */
  submodules?: string[]
  dependencies: boolean
  wraps: string[]
  /** Folders that the build deletes before it begins. */
  without: string[]
}

/** The commands in one line of a build script. */
function commandsIn(line: string): string[] {
  if (/^default_dl [\w.-]+$/.test(line)) return []
  const text = /^echo (["'])(.*)\1$/.exec(line)?.[2]?.replaceAll('\\"', '"')
  return text?.replace(/retry-tool sh -c "([^"]*)"/, '$1').split(' && ') ?? [line]
}

/** Reads what a build script fetches. It stops at a step that nobody has looked at yet. */
export function stepsOf(part: string, text: string, hasCrates: boolean): Steps {
  const script = text.replaceAll('\r\n', '\n')
  const whole = /^ffbuild_dockerdl\(\) \{\n([\s\S]*?)^\}/m.exec(script)
  const strange = (what: string) => new Error(`${part} fetches something in a new way: ${what}`)
  const rest = whole ? script.replace(whole[0], '') : script
  const later = FETCHES_LATER.exec(rest) ?? /ffbuild_dockerdl.*/.exec(rest)
  if (later) throw strange(later[0])
  for (const [name, number] of script.matchAll(/SCRIPT_(?:REPO|MIRROR)(\d*)/g)) {
    if (!new RegExp(`^SCRIPT_REPO${number}="`, 'm').test(script)) throw strange(name)
  }

  const steps: Steps = { dependencies: false, wraps: [], without: [] }
  const words = (list = '') => list.split(' ').filter(Boolean)
  for (const line of (whole?.[1] ?? '').split('\n').map((one) => one.trim())) {
    if (!line || line.startsWith('#')) continue
    const commands = commandsIn(line)
    for (const command of commands) {
      if (LEFT_OUT.some((left) => left.part === part && left.step === command)) continue
      const submodules = SUBMODULES.exec(command)
      const wraps = /^meson subprojects download((?: [\w-]+)+)$/.exec(command)
      const deleted = commands.length === 1 && /^rm -rf \.git((?: \w+)+)$/.exec(command)
      if (submodules) steps.submodules = words(submodules[1])
      else if (wraps) steps.wraps.push(...words(wraps[1]))
      else if (deleted) steps.without = words(deleted[1])
      else if (command === './utils/git-sync-deps || exit $?') steps.dependencies = true
      else if (command === VENDOR && hasCrates) continue
      else if (!PLAIN_COMMANDS.some((plain) => plain.test(command))) throw strange(line)
    }
  }
  return steps
}

/** The first of these lines that is there switches a library off for Windows, or for every build under the LGPL. */
const OFF = [
  '[[ $TARGET != linux* ]] && return -1',
  '[[ $TARGET == linux* ]] || return 1',
  '[[ $VARIANT == lgpl* ]] && return -1',
  '[[ $VARIANT == nonfree* ]] || return -1',
  'return -1',
]

function isOff(script: string): boolean {
  const body = /^ffbuild_enabled\(\) \{\n([\s\S]*?)^\}/m.exec(script)?.[1] ?? ''
  for (const line of body.split('\n')) {
    // Lines further in belong to a condition of their own.
    if (OFF.some((off) => line === `    ${off}`)) return true
    if (line.includes('return 0')) return false
  }
  return false
}

/** Stops when a script brings something into this FFmpeg and is not in ffmpeg-libraries.json. */
export async function assertAllListed(scripts: string, listed: string[]): Promise<void> {
  const names = (await readdir(scripts, { recursive: true })).filter((name) => name.endsWith('.sh'))
  const read = async (name: string) => ({
    part: name.replaceAll('\\', '/'),
    script: (await readFile(join(scripts, name), 'utf8')).replaceAll('\r\n', '\n'),
  })
  const all = await Promise.all(names.map(read))
  const sourcesOf = (script: string) =>
    (script.match(/^SCRIPT_(?:REPO|COMMIT|REV|TAG)\d*=.*/gm) ?? []).join('\n')
  // FreeType is built twice from the same source code.
  const known = new Set(
    all.filter(({ part }) => listed.includes(part)).map(({ script }) => sourcesOf(script)),
  )
  const isKnown = ({ part, script }: (typeof all)[number]) =>
    known.has(sourcesOf(script)) ||
    NOT_USED.includes(part) ||
    (/^SCRIPT_SKIP="1"$/m.test(script) && !script.includes('SCRIPT_REPO')) ||
    isOff(script)
  const missing = all
    .filter((one) => !isKnown(one))
    .map(({ part }) => part)
    .sort()
  if (missing.length > 0) {
    throw new Error(`Not in ffmpeg-libraries.json, but in this FFmpeg: ${missing.join(', ')}`)
  }
}
