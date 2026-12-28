import { languageName } from '@shared/facts/text/language-names'
import type { SaidLine, SavedTrack } from '@shared/facts/text/said-lines'
import type { RequestInput } from '@shared/api'
import type { BackendOptions } from '@shared/backend/options'
import { openSaved, savedName } from '@platform/saving'
import { runProgram } from '@platform/run-program'
import { timedLines } from './timed-lines'

/** The user can go back to another language or video at once. */
const KEPT = 6
/** Subtitles of a whole day are smaller. */
const MOST_BYTES = 5_000_000
/** A video of many gigabytes has to be read as a whole on a phone. */
const TIME_LIMIT_MS = 180_000
/** What Grabmux writes behind the name of the video, like ".en-auto.srt". */
const BESIDE = /^\.([a-z]{2,8}(?:-\w+)*?)(-auto|-translated)?\.(srt|vtt|ass)$/i
/** How a track is called inside a file, see trackName. */
const INSIDE = /^(.{1,80}?)(?: \((automatic|machine translation)\))?$/

const MADE_BY = { '-auto': ', automatic', '-translated': ', machine translation' } as const

type Options = Pick<BackendOptions, 'history' | 'programs' | 'filesBeside' | 'readBeside'>
type Wish = RequestInput<'subtitles:saved'>
interface Found extends SavedTrack {
  isAutomatic: boolean
  /** Beside the video, or the number inside it. */
  from: { file: string } | { number: number }
}

/** Reads the subtitles that Grabmux saved with a video, and no other file. */
export class SavedSubtitles {
  private readonly kept = new Map<string, SaidLine[]>()
  private stop = () => Promise.resolve()

  constructor(private readonly options: Options) {}

  async list(wish: Wish): Promise<SavedTrack[]> {
    return (await this.find(wish)).map(({ id, name }) => ({ id, name }))
  }

  /** Null if they cannot be read. */
  async lines({ track, ...wish }: RequestInput<'subtitles:lines'>): Promise<SaidLine[] | null> {
    const saved = this.fileOf(wish)
    if (!saved) return null
    const key = `${wish.id} ${saved.file} ${track}`
    const kept = this.kept.get(key)
    if (kept) return kept
    const found = (await this.find(wish)).find(({ id }) => id === track)
    if (!found) return null
    const { from, isAutomatic } = found
    const text = await (
      'file' in from
        ? this.options.readBeside(from.file, saved.savedAt, MOST_BYTES)
        : this.take(saved.file, from.number)
    ).catch(() => null)
    if (text === null) return null
    const lines = timedLines(text, isAutomatic)
    this.kept.set(key, lines)
    const [oldest] = this.kept.keys()
    if (this.kept.size > KEPT) this.kept.delete(oldest!)
    return lines
  }

  private fileOf({ id, index }: Wish): { file: string; savedAt: number } | null {
    const item = this.options.history.list().find((one) => one.id === id)
    const file = (item?.files ?? (item ? [item] : []))[index]?.file
    return item && file ? { file, savedAt: item.finishedAt } : null
  }

  private async find(wish: Wish): Promise<Found[]> {
    const saved = this.fileOf(wish)
    if (!saved) return []
    const [beside, inside] = await Promise.all([
      this.beside(saved.file).catch(() => []),
      this.inside(saved.file).catch(() => []),
    ])
    // The same language can be in the file and beside it.
    return [...new Map([...inside, ...beside].map((one) => [one.name, one])).values()]
  }

  private async beside(video: string): Promise<Found[]> {
    const start = savedName(video).length
    const files = await this.options.filesBeside(video)
    return files.flatMap(({ file, name }) => {
      const [, language, made] = BESIDE.exec(name.slice(start)) ?? []
      if (!language) return []
      const madeBy = made ? MADE_BY[made.toLowerCase() as keyof typeof MADE_BY] : ''
      return {
        id: `beside:${language}${made ?? ''}`,
        name: `${languageName(language)}${madeBy}`,
        isAutomatic: made === '-auto',
        from: { file },
      }
    })
  }

  private async inside(video: string): Promise<Found[]> {
    const { ffprobe } = await this.options.programs()
    const { args, input } = openSaved(video)
    const show = 'stream=index:stream_tags=language,title,handler_name'
    const lines: string[] = []
    const { finished } = runProgram({
      file: ffprobe.path,
      args: ['-v', 'error', '-select_streams', 's', '-show_entries', show, '-of', 'json', ...args],
      input,
      timeLimitMs: TIME_LIMIT_MS,
      onLine: (line, source) => void (source === 'stdout' && lines.push(line)),
    })
    if ((await finished).code !== 0) return []
    const { streams = [] } = JSON.parse(lines.join('\n')) as { streams?: { tags?: Tags }[] }
    return streams.map(({ tags = {} }, number) => {
      const isNamed = tags.handler_name && tags.handler_name !== 'SubtitleHandler'
      const title = tags.title ?? (isNamed ? tags.handler_name! : languageName(tags.language ?? ''))
      const [, name = '', made] = INSIDE.exec(title) ?? []
      return {
        id: `inside:${number}`,
        name: `${name || `Language ${number + 1}`}${made ? `, ${made}` : ''}`,
        isAutomatic: made === 'automatic',
        from: { number },
      }
    })
  }

  /** Takes them out of a video as SRT. Only one at a time, because it can take a while. */
  private async take(video: string, number: number): Promise<string | null> {
    await this.stop()
    const { ffmpeg } = await this.options.programs()
    const { args, input } = openSaved(video)
    const lines: string[] = []
    let size = 0
    const program = runProgram({
      file: ffmpeg.path,
      args: [
        ...['-nostdin', '-hide_banner', '-v', 'error', ...args],
        ...['-map', `0:s:${number}`, '-c:s', 'srt', '-f', 'srt', 'pipe:1'],
      ],
      input,
      timeLimitMs: TIME_LIMIT_MS,
      onLine: (line, source) => {
        if (source !== 'stdout') return
        size += line.length
        if (size < MOST_BYTES) lines.push(line)
      },
    })
    this.stop = program.stop
    const { code } = await program.finished
    return code === 0 && size < MOST_BYTES ? lines.join('\n') : null
  }
}

type Tags = Partial<Record<'language' | 'title' | 'handler_name', string>>
