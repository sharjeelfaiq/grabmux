import { z } from 'zod'
import { formatDuration } from './format-duration'

/** The longest video of a site is much shorter. */
const seconds = z.number().min(0).max(1_000_000)

/** What is saved of a video when the user does not want all of it. */
export const partSchema = z
  .object({
    /** In seconds, from the beginning of the video. */
    start: seconds,
    /** Null for the end of the video, because sites round its length. */
    end: seconds.nullable(),
    /** The name of the chapter. */
    title: z.string().max(200).optional(),
    /** Begins exactly there. For this, the picture is converted. */
    isExact: z.literal(true).optional(),
  })
  .refine(({ start, end }) => end === null || end > start)
/** So many can be saved in one go. */
export const MAX_PARTS = 50
export type Part = z.infer<typeof partSchema>

/** Reads what people type: 1:02:03, 2:05, 125 or 12.5. Nothing if it is no time. */
export function readTime(text: string): number | undefined {
  const [, hours, minutes, rest] =
    /^(?:(?:(\d{1,3}):)?(\d{1,3}):)?(\d{1,6}(?:[.,]\d{1,3})?)$/.exec(text.trim()) ?? []
  if (rest === undefined) return undefined
  const last = Number(rest.replace(',', '.'))
  if (minutes !== undefined && last >= 60) return undefined
  if (hours !== undefined && Number(minutes) >= 60) return undefined
  return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + last
}

/** The same the other way round. Parts of a second are shown only where there are some. */
export function timeText(time: number): string {
  const thousandths = Math.round(time * 1000)
  const rest = thousandths % 1000
  const whole = formatDuration((thousandths - rest) / 1000)
  return rest === 0 ? whole : `${whole}.${String(rest).padStart(3, '0').replace(/0+$/, '')}`
}

export const partText = ({ start, end }: Part): string =>
  `${timeText(start)} to ${end === null ? 'the end' : timeText(end)}`

export const isSamePart = (one: Part | undefined, other: Part | undefined): boolean =>
  one?.start === other?.start && one?.end === other?.end

/** For the name of a file, where a colon is not allowed. */
export function partInName({ start, end }: Part): string {
  const inName = (time: number) => {
    const [last, minutes, hours] = timeText(time).split(':').reverse()
    return `${hours ? `${hours}h` : ''}${minutes!.padStart(hours ? 2 : 1, '0')}m${last!}s`
  }
  return `${inName(start)} to ${end === null ? 'end' : inName(end)}`
}

/** How long it is. Null if nobody knows where the video ends. */
export function lengthOf({ start, end }: Part, videoSeconds: number | null): number | null {
  const last = end ?? videoSeconds
  return last === null ? null : Math.max(0, last - start)
}
