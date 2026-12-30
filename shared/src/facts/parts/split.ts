import { z } from 'zod'

/** Saves a video as one file for each of its chapters. */
export const splitSchema = z.object({
  /** Where the chapters begin that the user does not want, in seconds. */
  without: z.array(z.number().min(0).max(1_000_000)).max(5000).optional(),
  /** The whole video is saved beside them. */
  keepsWhole: z.literal(true).optional(),
})
export type Split = z.infer<typeof splitSchema>

/** A single chapter is the whole video. */
export const canSplit = (chapters: readonly unknown[]): boolean => chapters.length > 1

export const wantedChapters = <T extends { startSeconds: number }>(
  chapters: readonly T[],
  { without = [] }: Split,
): T[] => chapters.filter(({ startSeconds }) => !without.includes(startSeconds))

export const countFiles = (count: number): string => (count === 1 ? '1 file' : `${count} files`)
