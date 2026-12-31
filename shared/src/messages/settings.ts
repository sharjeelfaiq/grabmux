import { z } from 'zod'
import { usualContainerSchema, qualityChoiceSchema } from '@shared/facts/video/quality'
import { subtitleFormatSchema, usualLanguagesSchema } from '@shared/facts/text/subtitles'
import { sponsorKindSchema, sponsorWishSchema } from '@shared/facts/parts/sponsors'
import { presetsSchema } from '@shared/facts/video/preset'
import { proxyModeSchema } from '@shared/facts/internet/proxy'
import { speedLimitSchema } from '@shared/facts/downloads/speed-limit'
import { themeSchema } from '@shared/facts/app/theme'
import { deviceSoundsSchema, soundChoiceSchema } from './sounds'

/** Room for a long list of links. */
export const MAX_CLIPBOARD = 20_000

/**
 * What Grabmux does with a video link that was copied in another app: nothing, put it into the link
 * field when the user opens Grabmux, or also tell the user at once. Android cannot do the last one.
 */
const copiedLinksSchema = z.enum(['off', 'fill', 'notify'])
export type CopiedLinks = z.infer<typeof copiedLinksSchema>

/** The picture of a video as the cover of a file with only its sound. */
const soundCoverSchema = z.enum(['whole', 'square', 'none'])
export type SoundCover = z.infer<typeof soundCoverSchema>

/** What the close button of the window does. Android has no such button. */
const whenClosedSchema = z.enum(['ask', 'hide', 'exit'])
export type WhenClosed = z.infer<typeof whenClosedSchema>

const fileNameSchema = z.enum(['title', 'channel', 'date'])
const fileDateSchema = z.enum(['saved', 'published'])

/** The size of subtitles while watching. */
const subtitleSizeSchema = z.enum(['small', 'normal', 'large'])

/** In steps of Chromium: 0 is the normal size, and each whole step is a fifth more. */
export const WINDOW_ZOOM = { least: -2, most: 5 }

export const settingsSchema = z.object({
  /** Windows Downloads until the user chooses another folder. */
  saveFolder: z.string().min(1),
  defaultQuality: qualityChoiceSchema,
  defaultContainer: usualContainerSchema,
  presets: presetsSchema,
  /** The name of the one that is used in place of the default quality. */
  defaultPreset: z.string().nullable(),
  /** True once the user has confirmed the notice about permission. */
  noticeRead: z.boolean(),
  /** The same for the notice about who sees that a story was opened. */
  storyNoticeRead: z.boolean(),
  /** True once Windows has said where a minimised Grabmux is. A phone has no such place. */
  hiddenNoticeRead: z.boolean(),
  whenClosed: whenClosedSchema,
  /** How large everything in the window is. Android has its own size of text for all apps. */
  windowZoom: z.number().min(WINDOW_ZOOM.least).max(WINDOW_ZOOM.most),
  theme: themeSchema,
  /** The colours that Android makes from the wallpaper. Windows has no such colours. */
  wallpaperColours: z.boolean(),
  /** Windows notifications when a download or the queue ends. */
  notifications: z.boolean(),
  /** Whether something is heard with them, and what, see sounds.ts. */
  sounds: z.boolean(),
  notificationSound: soundChoiceSchema,
  /** How far a download is, in the status bar of Android 16. Windows has the taskbar for it. */
  statusBar: z.boolean(),
  /** A link that another app shares opens a panel above that app. On Windows, links are copied and not shared. */
  sharePanel: z.boolean(),
  copiedLinks: copiedLinksSchema,
  /** Downloads wait while the connection can cost data. */
  onlyFreeConnection: z.boolean(),
  /** Its address is kept encrypted, see backend/proxy/. */
  proxy: proxyModeSchema,
  /** For connections where IPv6 does not work well. */
  onlyIPv4: z.boolean(),
  /** For sites that send a video in many small pieces. */
  severalPieces: z.boolean(),
  /** Links of sites that nobody tested may be tried, after a notice. */
  untestedSites: z.boolean(),
  /** yt-dlp, and on Windows Deno, are renewed without asking (GM-342). */
  renewsItself: z.boolean(),
  /** True once Grabmux has offered that. */
  renewalOffered: z.boolean(),
  /** AI apps on this PC may save videos through Grabmux. Only the Windows app can do that. */
  aiApps: z.boolean(),
  /** They may also search the saved videos and look at pictures of them. */
  aiSavedVideos: z.boolean(),
  /** For everything that is downloaded, except the recording of a stream. */
  speedLimit: speedLimitSchema,
  /** Title, channel, date and link are written into each saved file. */
  fileDetails: z.boolean(),
  /** Writes the chapters of a video into its file. */
  chapters: z.boolean(),
  soundCover: soundCoverSchema,
  videoCover: z.boolean(),
  /** Chosen by themselves if a video has them, as codes like "en". */
  subtitleLanguages: usualLanguagesSchema,
  subtitleFormat: subtitleFormatSchema,
  /** While watching in Grabmux, and in which language, by its name. */
  showSubtitles: z.boolean(),
  watchLanguage: z.string().max(120).nullable(),
  subtitleSize: subtitleSizeSchema,
  /** What is said in the saved videos is kept, to search in it. */
  keepTexts: z.boolean(),
  /** Inside the video in place of a file beside it. */
  embedSubtitles: z.boolean(),
  /** What happens with the parts that viewers have marked in videos of YouTube. */
  sponsorParts: sponsorWishSchema,
  sponsorKinds: z.array(sponsorKindSchema),
  /** True once the user has read which service is asked about them. */
  sponsorNoticeRead: z.boolean(),
  /** What the name of a file begins with. The title is always in it. */
  fileName: fileNameSchema,
  idInName: z.boolean(),
  /** The day of the download, or the day on which the video was published. */
  fileDate: fileDateSchema,
  siteFolders: z.boolean(),
  channelFolders: z.boolean(),
  /** For the videos of a playlist, channel or profile that was added as a whole. */
  listFolders: z.boolean(),
  /** Songs of an album are saved like "03 Song". */
  shortAlbumNames: z.boolean(),
})
export type Settings = z.infer<typeof settingsSchema>

/** Google Drive for Windows can keep "My Drive" in a folder of the PC, or on a letter of its own. */
export const driveKindSchema = z.enum(['folder', 'virtual'])
export type DriveKind = z.infer<typeof driveKindSchema>

const driveFolderSchema = z.object({ folder: z.string(), kind: driveKindSchema })
/** Where "My Drive" is on this PC. */
export type DriveFolder = z.infer<typeof driveFolderSchema>

const settingsReply = settingsSchema.extend({
  saveFolderFound: z.boolean(),
  /** It is the one from before the user chose another. */
  saveFolderIsUsual: z.boolean(),
  /** Set if the folder is in Google Drive. */
  saveFolderDrive: driveKindSchema.nullable(),
})
export type SettingsReply = z.infer<typeof settingsReply>

export const settingsRequests = {
  'settings:get': { input: z.undefined(), output: settingsReply },
  'settings:set': {
    input: settingsSchema.omit({ saveFolder: true }).partial().strict(),
    output: settingsReply,
  },
  'sounds:look': { input: z.undefined(), output: deviceSoundsSchema },
  /** The user has pressed it. So it also replaces a sound that they had set in Android. */
  'sounds:choose': { input: z.object({ choice: soundChoiceSchema }), output: settingsReply },
  /** Opens the Windows folder picker. The page never names a folder itself. */
  'folder:choose': { input: z.undefined(), output: settingsReply },
  /** Goes back to Downloads, which Android's picker does not offer. */
  'folder:reset': { input: z.undefined(), output: settingsReply },
  /** Google Drive on this PC. Null if there is none, and on Android. */
  'folder:drive': { input: z.undefined(), output: driveFolderSchema.nullable() },
  /** Makes the folder "Grabmux" in Google Drive and saves there from now on. */
  'folder:use-drive': { input: z.undefined(), output: settingsReply },
  /** Text only, and only when the user presses Paste. */
  'clipboard:read': { input: z.undefined(), output: z.string().max(MAX_CLIPBOARD) },
  /**
   * The video link that the user copied in another app, for when Grabmux comes to the front. Null
   * when there is none, when it was offered before, and when the user does not want this.
   */
  'clipboard:take-link': { input: z.undefined(), output: z.string().nullable() },
} as const
