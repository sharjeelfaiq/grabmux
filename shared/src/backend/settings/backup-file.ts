import { z } from 'zod'
import { sha256 } from '@platform/system'
import type { Settings } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { collectionNameSchema, MOST_COLLECTIONS } from '@shared/messages/collections'
import { movedSettingsSchema, type MovedSettings } from '@shared/messages/backup'
import { hintIdSchema, type HintId } from '@shared/facts/guide/hints'
import { qualityChoiceSchema } from '@shared/facts/video/quality'
import { savedIdSchema } from '@shared/facts/saved/saved-id'
import { fileCutsSchema } from '@shared/facts/parts/place-in-file'
import { copiedDescriptionSchema, copiedTextSchema, type CopiedTexts } from './copied-texts'

/** Goes up when an older version of Grabmux could misunderstand the file. */
const FORMAT = 1

/** A file inside the save folder, as folders and a name with "/" between them. */
const place = z.string().max(1000)
const title = z.string().max(500)
/** The size of a file, to know it again. Copies of older versions do not say it. */
const bytes = z.number().int().min(1).optional().catch(undefined)
const memorySchema = z.object({
  videoId: savedIdSchema,
  quality: qualityChoiceSchema,
  /** In milliseconds. */
  finishedAt: z.number().int().min(0),
  place,
})
const videoSchema = memorySchema.extend({
  title,
  bytes,
  durationSeconds: z.number().min(0).nullable(),
  /** Those of its chapters, if it was split. */
  files: z.array(z.object({ title, place, bytes })).min(1).max(1000).optional(),
  /** The names of its collections. */
  collections: z.array(z.string()).max(MOST_COLLECTIONS).optional().catch(undefined),
  isFavourite: z.literal(true).optional().catch(undefined),
  cuts: fileCutsSchema.optional().catch(undefined),
})

const aboutSchema = z.object({
  /** In milliseconds. */
  madeAt: z.number().int().min(0),
  system: z.enum(['Windows', 'Android']),
})
const contentSchema = aboutSchema.extend({
  settings: z.record(z.string(), z.unknown()),
  history: z.array(z.unknown()),
  remembered: z.array(z.unknown()),
  /** Older versions did not have them. */
  collections: z.array(z.unknown()).default([]),
  endedHints: z.array(z.unknown()).default([]).catch([]),
  texts: z.array(z.unknown()).default([]).catch([]),
  descriptions: z.array(z.unknown()).default([]).catch([]),
})
const fileSchema = z.object({
  app: z.literal(APP_NAME),
  format: z.number().int().min(1),
  /** Of the content, to notice a file that was cut off or changed. */
  sha256: z.string(),
  content: z.unknown(),
})

/** What is said in the videos and what stands below them is in it only if the user wanted that. */
export interface Backup extends z.infer<typeof aboutSchema>, CopiedTexts {
  settings: MovedSettings
  history: z.infer<typeof videoSchema>[]
  /** Saved videos that the history does not show any more. */
  remembered: z.infer<typeof memorySchema>[]
  /** Their names, in the order of the user. */
  collections: string[]
  /** Hints that the user has answered. */
  endedHints: HintId[]
}

/** Sign-ins, logs and pictures are not in it, because nothing here reads them. */
export async function writeBackup(
  backup: Omit<Backup, 'settings'> & { settings: Settings },
): Promise<string> {
  const content = { ...backup, settings: movedSettingsSchema.parse(backup.settings) }
  const sum = await sha256(JSON.stringify(content))
  return JSON.stringify({ app: APP_NAME, format: FORMAT, sha256: sum, content })
}

const DAMAGED = `This file is not a copy from ${APP_NAME}, or it is damaged. Nothing was changed.`
const NEWER = `A newer version of ${APP_NAME} made this copy, so nothing was changed. Update ${APP_NAME} here, then open the copy again.`

/** Answers with what is wrong if the file cannot be used. */
export async function readBackup(text: string): Promise<Backup | string> {
  const file = fileSchema.safeParse(parse(text))
  if (!file.success) return DAMAGED
  if (file.data.format > FORMAT) return NEWER
  const content = contentSchema.safeParse(file.data.content)
  const sum = await sha256(JSON.stringify(file.data.content))
  if (!content.success || sum !== file.data.sha256) return DAMAGED
  const { settings, history, remembered, collections, endedHints, ...others } = content.data
  const { madeAt, system, texts, descriptions } = others
  return {
    ...{ madeAt, system },
    settings: usableSettings(settings),
    history: usable(videoSchema, history),
    remembered: usable(memorySchema, remembered),
    collections: usable(collectionNameSchema, collections).slice(0, MOST_COLLECTIONS),
    endedHints: usable(hintIdSchema, endedHints),
    texts: usable(copiedTextSchema, texts),
    descriptions: usable(copiedDescriptionSchema, descriptions),
  }
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** One entry that makes no sense must not hide the others. */
const usable = <T extends z.ZodType>(schema: T, entries: unknown[]): z.output<T>[] =>
  entries.flatMap((entry) => {
    const parsed = schema.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  })

/** Each setting by itself, because another version can have others. */
const usableSettings = (settings: Record<string, unknown>): MovedSettings =>
  Object.assign(
    {},
    ...Object.entries(settings).map(
      ([key, value]) => movedSettingsSchema.safeParse({ [key]: value }).data,
    ),
  ) as MovedSettings
