import { readFile, writeFile } from 'node:fs/promises'
import { runProgram } from '@platform/run-program'
import type { SubtitleFormat } from '@shared/subtitles'
import type { JobLog } from '@platform/job-log'

/** A piece of a video, in seconds from its beginning. */
export interface Cut {
  from: number
  to: number
}

const TIME = String.raw`(\d+):(\d\d):(\d\d)[,.](\d{3})`
const TIMES = new RegExp(`${TIME} *--> *${TIME}`)

const inMilliseconds = ([hours, minutes, seconds, rest]: string[]) =>
  Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1000 + Number(rest)

function asTime(milliseconds: number): string {
  const two = (value: number) => String(Math.floor(value)).padStart(2, '0')
  const [hours, minutes] = [milliseconds / 3_600_000, (milliseconds / 60_000) % 60]
  const rest = String(milliseconds % 1000).padStart(3, '0')
  return `${two(hours)}:${two(minutes)}:${two((milliseconds / 1000) % 60)},${rest}`
}

/** The lines of an SRT that are said in this piece, with their times counted from its beginning. */
export function cutSrt(text: string, { from, to }: Cut): string {
  const [first, last] = [Math.round(from * 1000), Math.round(to * 1000)]
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const times = TIMES.exec(block)
      if (!times) return []
      const start = Math.max(inMilliseconds(times.slice(1, 5)), first)
      const end = Math.min(inMilliseconds(times.slice(5, 9)), last)
      const words = block.slice(times.index + times[0].length).replace(/^[^\n]*\n?/, '')
      if (end <= start || words.trim() === '') return []
      return [`${asTime(start - first)} --> ${asTime(end - first)}\n${words.trimEnd()}`]
    })
  return lines.map((line, index) => `${index + 1}\n${line}\n`).join('\n')
}

interface Options {
  ffmpeg: string
  /** Where the SRT of this piece goes. */
  output: string
  log?: JobLog
  onStart: (stop: () => Promise<void>) => void
}

/**
 * Cuts an SRT file and makes the wanted type of it. Answers with the new file, or with nothing if
 * nobody says anything in this piece.
 */
export async function cutSubtitles(
  file: string,
  cut: Cut,
  type: SubtitleFormat,
  { ffmpeg, output, log, onStart }: Options,
): Promise<string | undefined> {
  const text = cutSrt(await readFile(file, 'utf8'), cut)
  if (text === '') return undefined
  await writeFile(output, text)
  if (type === 'srt') return output
  const converted = output.replace(/srt$/, type)
  const program = runProgram({
    file: ffmpeg,
    args: ['-nostdin', '-hide_banner', '-v', 'warning', '-y', '-i', output, converted],
    log,
  })
  onStart(program.stop)
  const { code } = await program.finished
  if (code !== 0) throw new Error(`The subtitles could not be made into ${type}`)
  return converted
}
