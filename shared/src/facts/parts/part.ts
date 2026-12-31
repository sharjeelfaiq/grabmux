import { z } from 'zod'
import { timeText } from '@shared/common/time-text'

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
    /** Begins exactly there. For this, at least the beginning of the picture is converted. */
    isExact: z.literal(true).optional(),
  })
  .refine(({ start, end }) => end === null || end > start)
/** So many can be saved in one go. */
export const MAX_PARTS = 50
export type Part = z.infer<typeof partSchema>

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
