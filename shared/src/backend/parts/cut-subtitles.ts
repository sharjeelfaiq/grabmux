import { readFile, writeFile } from 'node:fs/promises'
import { runProgram } from '@platform/run-program'
import type { SubtitleFormat } from '@shared/facts/text/subtitles'
import { openFile } from '@shared/backend/engines/file-formats'
import type { JobLog } from '@platform/job-log'
import { inFile, type Cut } from './cuts'

const TIME = String.raw`(\d+):(\d\d):(\d\d)[,.](\d{3})`
const TIMES = new RegExp(`${TIME} *--> *${TIME}`)

const inMilliseconds = ([hours, minutes, seconds, rest]: string[]) =>
  Number(hours) * 3_600_000 + Number(minutes) * 60_000 + Number(seconds) * 1000 + Number(rest)

const milliseconds = (seconds: number) => Math.round(seconds * 1000)

function asTime(milliseconds: number): string {
  const two = (value: number) => String(Math.floor(value)).padStart(2, '0')
  const [hours, minutes] = [milliseconds / 3_600_000, (milliseconds / 60_000) % 60]
  const rest = String(milliseconds % 1000).padStart(3, '0')
  return `${two(hours)}:${two(minutes)}:${two((milliseconds / 1000) % 60)},${rest}`
}

/** What an SRT says, and when. */
export const linesOf = (text: string): { from: number; to: number; words: string }[] =>
  text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const times = TIMES.exec(block)
      if (!times) return []
      const from = inMilliseconds(times.slice(1, 5)) / 1000
      const to = inMilliseconds(times.slice(5, 9)) / 1000
      const words = block.slice(times.index + times[0].length).replace(/^[^\n]*\n?/, '')
      return [{ from, to, words: words.trimEnd() }]
    })

/** The lines of an SRT that are said in these pieces, with their times in a file that has only those. */
export function cutSrt(text: string, cuts: readonly Cut[]): string {
  const lines = linesOf(text).flatMap(({ from, to, words }) => {
    // What is said around a part that was left out stays one line.
    const found = inFile(cuts, { from, to })
    const [start, end] = [found[0]?.from ?? 0, found.at(-1)?.to ?? 0].map(milliseconds)
    if (end! <= start! || words.trim() === '') return []
    return [`${asTime(start!)} --> ${asTime(end!)}\n${words}`]
  })
  return lines.map((line, index) => `${index + 1}\n${line}\n`).join('\n')
}

interface Options {
  ffmpeg: string
  /** Where the new SRT goes. */
  output: string
  log?: JobLog
  onStart: (stop: () => Promise<void>) => void
}

/**
 * Cuts an SRT file and makes the wanted type of it. Answers with the new file, or with nothing if
 * nobody says anything there.
 */
export async function cutSubtitles(
  file: string,
  cuts: readonly Cut[],
  type: Exclude<SubtitleFormat, 'txt'>,
  { ffmpeg, output, log, onStart }: Options,
): Promise<string | undefined> {
  const text = cutSrt(await readFile(file, 'utf8'), cuts)
  if (text === '') return undefined
  await writeFile(output, text)
  if (type === 'srt') return output
  const converted = output.replace(/srt$/, type)
  const program = runProgram({
    file: ffmpeg,
    timeLimitMs: 60_000,
    args: ['-nostdin', '-hide_banner', '-v', 'warning', '-y', ...openFile(output), converted],
    log,
  })
  onStart(program.stop)
  const { code } = await program.finished
  if (code !== 0) throw new Error(`The subtitles could not be made into ${type}`)
  return converted
}
