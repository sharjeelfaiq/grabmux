import { z } from 'zod'
import { driveKindSchema, settingsSchema } from './settings'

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

const closed = z.object({ status: z.literal('closed') })
const refused = z.object({ status: z.literal('refused'), message: z.string() })
const madeBy = {
  status: z.literal('ok'),
  /** In milliseconds. */
  madeAt: z.number(),
  system: z.enum(['Windows', 'Android']),
}

const openReply = z.discriminatedUnion('status', [
  closed,
  refused,
  z.object({
    ...madeBy,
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
  closed,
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

const workSchema = z.object({
  what: z.enum(['backup', 'restore']),
  step: z.enum(['idle', 'looking', 'copying', 'done', 'stopped', 'failed']),
  /** Of the video that is copied now. */
  title: z.string().nullable(),
  /** So many are over, of all that have to be copied. A backup counts files, and a restore counts videos. */
  done: z.number(),
  all: z.number(),
  bytes: z.number(),
  total: z.number(),
  copied: z.number(),
  /** Files that the backup has already. */
  there: z.number(),
  /** Files that are not on this device any more. */
  gone: z.number(),
  /** Files that the drive does not take. */
  tooLarge: z.number(),
  /** Files that are no video, sound or picture, whatever they are called. */
  refused: z.number(),
  /** Files that could not be read or written. */
  unread: z.number(),
  /** Videos of which the backup has no file. */
  missing: z.number(),
  problem: z.string().nullable(),
  /** Where the backup goes. Null until the user has chosen it. */
  folder: z.string().nullable(),
  /** Set if that folder is in Google Drive. */
  drive: driveKindSchema.nullable(),
  /** When the last whole backup was made, in milliseconds. */
  lastAt: z.number().nullable(),
})
/** How far a backup or a restore is, and what became of the last one. */
export type BackupWorkState = z.infer<typeof workSchema>

const restoreReply = z.discriminatedUnion('status', [
  closed,
  refused,
  // The time and the system are those of the newest list.
  z.object({
    ...madeBy,
    /** Lists that could not be read. */
    badLists: z.number(),
    videos: z.number(),
    /** Those whose files are on this device already. */
    here: z.number(),
    /** Those that can be copied, and how large they are together. */
    ready: z.number(),
    bytes: z.number(),
    /** Those of which the backup has no file. */
    missing: z.number(),
    /** Those of them that the list of this device has already. */
    listed: z.number(),
    /** Files with the right name that are not the ones in the list. */
    changed: z.number(),
  }),
])
export type RestoreReply = z.infer<typeof restoreReply>
export type RestoreContent = Extract<RestoreReply, { status: 'ok' }>

/**
 * One file with the history, the settings and the presets, for another device. And a folder with all saved files
 * beside such a list.
 */
export const backupRequests = {
  /** The user chooses the place. The page never names a file. */
  'backup:save': { input: z.strictObject({ withTexts: z.boolean() }), output: saveReply },
  /** Reads the file that the user chooses, and changes nothing. */
  'backup:open': { input: z.undefined(), output: openReply },
  /** Adds the videos of the file that was opened last. */
  'backup:add-videos': { input: z.undefined(), output: addReply },
  'backup:state': { input: z.undefined(), output: workSchema },
  /** The user chooses the folder, or it is made in Google Drive. */
  'backup:choose-folder': { input: z.strictObject({ drive: z.boolean() }), output: workSchema },
  /** Answers at once, and the page asks how far it is. The same for a restore. */
  'backup:start': { input: z.undefined(), output: workSchema },
  /** Ends a backup or a restore, or forgets the backup that was opened. */
  'backup:stop': { input: z.undefined(), output: workSchema },
  /** Looks at the backup that the user chooses, and changes nothing. "more" adds files to those chosen before. */
  'restore:open': { input: z.strictObject({ more: z.boolean() }), output: restoreReply },
  /** Copies what the backup that was opened last has and this device does not. */
  'restore:start': { input: z.undefined(), output: workSchema },
} as const
