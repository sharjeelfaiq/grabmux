import { z } from 'zod'
import { settingsSchema } from './settings'

/** The others belong to one device, or are the yes of a person who has read something there. */
export const movedSettingsSchema = settingsSchema
  .omit({
    ...{ saveFolder: true, noticeRead: true, storyNoticeRead: true, sponsorNoticeRead: true },
    ...{ hiddenNoticeRead: true, whenClosed: true, windowZoom: true },
    ...{ proxy: true, onlyIPv4: true, aiApps: true, aiSavedVideos: true },
    ...{ renewsItself: true, renewalOffered: true },
  })
  .partial()
export type MovedSettings = z.infer<typeof movedSettingsSchema>

const openReply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('closed') }),
  z.object({ status: z.literal('refused'), message: z.string() }),
  z.object({
    status: z.literal('ok'),
    /** In milliseconds. */
    madeAt: z.number(),
    system: z.enum(['Windows', 'Android']),
    videos: z.number(),
    /** Those that the history of this device has already. */
    known: z.number(),
    collections: z.number(),
    /** Texts of videos that this device does not have yet. */
    texts: z.number(),
    settings: movedSettingsSchema,
  }),
])
export type BackupOpenReply = z.infer<typeof openReply>
/** What a copy contains, for the question before it is added. */
export type BackupContent = Extract<BackupOpenReply, { status: 'ok' }>

const saveReply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('closed') }),
  z.object({ status: z.literal('failed'), message: z.string() }),
  z.object({ status: z.literal('ok'), videos: z.number() }),
])
export type BackupSaveReply = z.infer<typeof saveReply>

const addReply = z.object({
  added: z.number(),
  /** Those of them whose file is not on this device. */
  missing: z.number(),
  /** How many videos got their text. */
  texts: z.number(),
})
export type BackupAddReply = z.infer<typeof addReply>

/** One file with the history, the settings and the presets, for another device. */
export const backupRequests = {
  /** The user chooses the place. The page never names a file. */
  'backup:save': { input: z.strictObject({ withTexts: z.boolean() }), output: saveReply },
  /** Reads the file that the user chooses, and changes nothing. */
  'backup:open': { input: z.undefined(), output: openReply },
  /** Adds the videos of the file that was opened last. */
  'backup:add-videos': { input: z.undefined(), output: addReply },
} as const
