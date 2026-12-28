import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { Preset } from '@shared/facts/video/preset'
import type { QualityChoice } from '@shared/facts/video/quality'
import { soundFormatSchema } from '@shared/facts/files/sound-format'
import { MAX_VIDEO_NAME, videoNameSchema } from '@shared/facts/files/video-name'
import { MOST_LETTERS, wordsIn } from '@shared/facts/search/search'
import type { Wish } from '../outside/outside-save'
import { presetNamed } from '../outside/video-facts'
import type { Typed } from './connection'

const OPTIONS = {
  quality: { type: 'string', short: 'q' },
  sound: { type: 'boolean', short: 's' },
  'sound-format': { type: 'string' },
  preset: { type: 'string', short: 'p' },
  folder: { type: 'string', short: 'f' },
  name: { type: 'string', short: 'n' },
  info: { type: 'boolean', short: 'i' },
  text: { type: 'boolean', short: 't' },
  language: { type: 'string', short: 'l' },
  find: { type: 'string' },
  file: { type: 'string' },
  'untested-site': { type: 'boolean' },
  timeout: { type: 'string' },
  json: { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const

/** What somebody wants from the command. */
type Command =
  | { name: 'help' | 'version' | 'mcp' }
  | { name: 'info'; link: string; mayTryUntested: boolean; isJson: boolean }
  | {
      name: 'text'
      link: string
      language?: string | undefined
      mayTryUntested: boolean
      isJson: boolean
    }
  | { name: 'find'; words: string; isJson: boolean }
  | { name: 'save'; wish: Wish; isJson: boolean }
  | { name: 'save-list'; file: string; wish: Omit<Wish, 'link'>; isJson: boolean }
  | { name: 'wrong'; message: string; isJson: boolean }

export const isForPrograms = (args: readonly string[]): boolean => args.includes('--json')

/** These options are all there are. Nothing that is typed is passed on to another program. */
export function readTyped({ args, folder }: Typed, presets: readonly Preset[]): Command {
  if (args.length === 1 && args[0] === 'mcp') return { name: 'mcp' }
  const isJson = isForPrograms(args)
  const wrong = (message: string): Command => ({ name: 'wrong', message, isJson })
  let parsed
  try {
    parsed = parseArgs({ args: [...args], options: OPTIONS, allowPositionals: true })
  } catch (error) {
    // Node.js explains more, which is about the code of a program.
    const [first] = (error instanceof Error ? error.message : String(error)).split(/\. |\n/)
    return wrong(`${first}.`)
  }
  const { values, positionals } = parsed
  if (values.help) return { name: 'help' }
  if (values.version) return { name: 'version' }
  // grabmux.exe watches the clock, because Grabmux itself may not start in time.
  if (values.timeout !== undefined && !/^[1-9]\d{0,5}$/.test(values.timeout)) {
    return wrong('--timeout needs a number of seconds, like 600.')
  }
  if (values.find !== undefined) {
    const others = Object.keys(values).filter((name) => !['find', 'json', 'timeout'].includes(name))
    if (positionals.length > 0 || others.length > 0) {
      return wrong('--find needs only the words, in quotation marks: grabmux --find "red kites"')
    }
    const words = wordsIn(values.find)
    return words
      ? { name: 'find', words, isJson }
      : wrong(`--find needs up to ${MOST_LETTERS} characters, and no link.`)
  }
  const [link = '', ...others] = positionals
  if (values.file !== undefined) {
    const { info, text, language, name } = values
    if (positionals.length > 0 || (info ?? text ?? language ?? name) !== undefined) {
      return wrong(
        '--file saves the links of a text file. Leave out the link, and what is for one video.',
      )
    }
  } else if (positionals.length === 0) return wrong('The link of a video is missing.')
  if (others.length > 0) {
    return wrong('Give one link. If it has a & in it, put it into quotation marks.')
  }

  const mayTryUntested = values['untested-site'] === true
  const { language } = values
  if (language !== undefined && !values.text) return wrong('--language belongs to --text.')
  if (values.info && values.text) return wrong('Use only one of --info and --text.')
  if (values.info || values.text) {
    const { quality, sound, preset, folder, name: ownName } = values
    const isAlone = !(quality ?? sound ?? values['sound-format'] ?? preset ?? folder ?? ownName)
    if (!isAlone) {
      const name = values.info ? '--info' : '--text'
      return wrong(`${name} saves nothing, so leave out what is about the file.`)
    }
    if (values.text) return { name: 'text', link, language, mayTryUntested, isJson }
    return { name: 'info', link, mayTryUntested, isJson }
  }

  const wish: Omit<Wish, 'link'> = { mayTryUntested }
  if (values.folder !== undefined) wish.folder = resolve(folder, values.folder)
  if (values.name !== undefined) {
    const name = videoNameSchema.safeParse(values.name)
    if (!name.success) return wrong(`--name needs a name with up to ${MAX_VIDEO_NAME} characters.`)
    wish.name = name.data
  }
  const wantsSound = values.sound || values['sound-format'] !== undefined
  const ways = [values.quality !== undefined, wantsSound, values.preset !== undefined]
  if (ways.filter(Boolean).length > 1) {
    return wrong('Use only one of --quality, --sound and --preset.')
  }
  if (values.quality !== undefined) {
    const quality = qualityOf(values.quality)
    if (!quality)
      return wrong(
        `Unknown quality "${values.quality}". Use best, plays-anywhere or a number like 1080.`,
      )
    wish.quality = quality
  }
  if (wantsSound) {
    const format = soundFormatSchema.optional().safeParse(values['sound-format']?.toLowerCase())
    if (!format.success) {
      return wrong(`Unknown format of the sound. Use ${soundFormatSchema.options.join(', ')}.`)
    }
    wish.quality = { kind: 'audio', format: format.data }
  }
  if (values.preset !== undefined) {
    const preset = presetNamed(presets, values.preset)
    if (!preset) {
      const names = presets.map(({ name }) => `"${name}"`).join(', ')
      return wrong(`There is no preset "${values.preset}". Yours are: ${names || 'none'}.`)
    }
    wish.preset = preset.id
  }
  if (values.file !== undefined) {
    return { name: 'save-list', file: resolve(folder, values.file), wish, isJson }
  }
  return { name: 'save', wish: { ...wish, link }, isJson }
}

function qualityOf(text: string): QualityChoice | undefined {
  const wanted = text.toLowerCase()
  if (wanted === 'best') return { kind: 'best' }
  if (wanted === 'plays-anywhere') return { kind: 'compatible' }
  const resolution = Number(/^(\d{2,5})p?$/.exec(wanted)?.[1])
  return resolution > 0 && resolution <= 20_000 ? { kind: 'resolution', resolution } : undefined
}

export const HELP = `Saves a video with Grabmux.

  grabmux <link> [options]

Without options it does what your settings in Grabmux say. It prints the path of the saved file.

  -q, --quality <quality>  best, plays-anywhere, or the most lines, like 1080
  -s, --sound              only the sound, as the site sends it
      --sound-format <f>   only the sound, as ${soundFormatSchema.options.join(', ')}
  -p, --preset <name>      one of your presets, like "Music"
  -f, --folder <folder>    where the file goes
  -n, --name <name>        what the video is called, in place of its title
  -i, --info               say what the video is and which qualities it has, and save nothing
  -t, --text               print what is said in the video, from its subtitles, and save nothing
  -l, --language <l>       the language of that text, like en or German
      --find <words>       list your saved videos with these words in the title or in what is said
      --file <file>        save the links of a text file with one link on each line
      --untested-site      also try a website that nobody has tested with Grabmux
      --timeout <seconds>  stop after so long, if it is not finished
      --json               print an answer for other programs
  -h, --help               show this
  -v, --version            show the version

Put the link into quotation marks: grabmux "https://www.youtube.com/watch?v=..."
Ctrl+C stops the download and deletes its unfinished files.

It ends with 0 when everything was saved, 1 when something was not, 2 when the command was wrong,
and 130 when you stopped it.

AI apps start "grabmux mcp" to save videos for you, if you allow that in Grabmux.

Save only videos that you own or have permission to save.`
