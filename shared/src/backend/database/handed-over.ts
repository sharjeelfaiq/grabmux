import { z } from 'zod'

/** Where a group of files begins. */
const placeSchema = z.object({
  /** The videos that are still to come. Each one has its number in the history and its time. */
  ids: z.array(z.string()),
  /** So many files of the first of them were in the group before. */
  skip: z.number(),
})
export type PlaceInBackup = z.infer<typeof placeSchema>

/**
 * One group of files of a backup, which Android handed to another app. Grabmux cannot see what became of them, and
 * Android can end it meanwhile, so the question about them is kept.
 */
export const handedOverSchema = z.object({
  /** To Google Drive, and not to an app from the Share menu. */
  isDrive: z.boolean(),
  step: z.number(),
  steps: z.number(),
  /** Files of this group, of those before it, and of the whole backup. */
  files: z.number(),
  done: z.number(),
  all: z.number(),
  from: placeSchema,
  /** The videos whose last file is in this group. Only these are in the backup after a yes. */
  whole: z.array(z.string()),
  next: placeSchema,
})
export type HandedOver = z.infer<typeof handedOverSchema>
