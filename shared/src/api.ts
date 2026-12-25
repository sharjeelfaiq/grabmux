import { z } from 'zod'
import { failureSchema } from './failures'
import { outageNewsSchema, type OutageNews } from './outage'
import { containerSchema, qualityChoiceSchema } from './quality'
import { subtitleChoiceSchema, subtitleResultSchema, subtitleTrackSchema } from './subtitles'
import { themeSchema } from './theme'
import { MAX_LINKS } from './video-link'

export { DOWNLOAD_EVENT, QUEUE_EVENT, LINK_EVENT, PAGE_EVENT } from './events'

// Everything the window and the backend say to each other is described here.

const jobId = z.string().min(1).max(64)
const MAX_PASTED = 4000
/** Room for a long list of links. */
export const MAX_CLIPBOARD = 20_000
const pastedText = z.string().max(MAX_PASTED)

/**
 * What Grabmux does with a video link that was copied in another app: nothing, put it into the link
 * field when the user opens Grabmux, or also tell the user at once. Android cannot do the last one.
 */
export const copiedLinksSchema = z.enum(['off', 'fill', 'notify'])
export type CopiedLinks = z.infer<typeof copiedLinksSchema>

export const settingsSchema = z.object({
  /** Windows Downloads until the user chooses another folder. */
  saveFolder: z.string().min(1),
  defaultQuality: qualityChoiceSchema,
  defaultContainer: containerSchema,
  /** True once the user has confirmed the notice about permission. */
  noticeRead: z.boolean(),
  theme: themeSchema,
  /** Windows notifications when a download or the queue ends. */
  notifications: z.boolean(),
  copiedLinks: copiedLinksSchema,
})
export type Settings = z.infer<typeof settingsSchema>

const settingsReply = settingsSchema.extend({ saveFolderFound: z.boolean() })
export type SettingsReply = z.infer<typeof settingsReply>

const availableSound = z.object({ estimatedBytes: z.number().nullable() }).nullable()
const availableQuality = z.object({
  resolution: z.number(),
  label: z.string(),
  estimatedBytes: z.number().nullable(),
})

export const videoSchema = z.object({
  id: z.string(),
  title: z.string(),
  channel: z.string().nullable(),
  durationSeconds: z.number().nullable(),
  thumbnailUrl: z.string().nullable(),
  /** Highest first. */
  qualities: z.array(availableQuality),
  /** YouTube also has copy-protected versions, which are not offered. */
  isPartlyProtected: z.boolean(),
  /** What 'Plays anywhere' would save. */
  compatible: availableQuality.nullable(),
  /** Null when the video has no separate audio stream. */
  audio: availableSound,
  /** Null when none of its separate audio streams is AAC. */
  audioM4a: availableSound,
  /** Real subtitles first, then automatic captions. */
  subtitles: z.array(subtitleTrackSchema),
})
export type Video = z.infer<typeof videoSchema>

const linkReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), id: z.string(), url: z.string() }),
  z.object({ ok: z.literal(false), problem: z.string(), message: z.string() }),
])

const detailsReply = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), video: videoSchema }),
  z.object({ status: z.literal('rejected'), message: z.string() }),
  z.object({ status: z.literal('failed'), failure: failureSchema }),
  /** A newer link was pasted before this one finished loading. */
  z.object({ status: z.literal('replaced') }),
])
export type DetailsReply = z.infer<typeof detailsReply>

const startReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), jobId, warnings: z.array(z.string()) }),
  z.object({
    ok: z.literal(false),
    problem: z.enum([
      'busy',
      'details-missing',
      'files-missing',
      'folder-missing',
      'folder-not-writable',
      'folder-of-app',
      'not-enough-space',
    ]),
    message: z.string(),
  }),
])
export type StartReply = z.infer<typeof startReply>

const downloadChoice = z.strictObject({
  videoId: z.string().min(1).max(64),
  quality: qualityChoiceSchema,
  subtitles: subtitleChoiceSchema.optional(),
})

const queueId = z.number().int().positive()
const queueState = z.object({
  /** In the order in which they are downloaded. */
  items: z.array(
    z.object({
      id: queueId,
      videoId: z.string(),
      title: z.string(),
      quality: qualityChoiceSchema,
      state: z.enum(['waiting', 'running', 'failed', 'done']),
      failure: failureSchema.shape.kind.nullable(),
      /** Waits, and is saved without another press. */
      isStarted: z.boolean(),
      /** Names the log of a failure since the app was opened. */
      log: failureSchema.shape.log,
      /** Names the download in progress reports, once it has started. */
      jobId: jobId.nullable(),
      subtitles: subtitleChoiceSchema.optional(),
      /** Languages that could not be saved with the video. */
      missingSubtitles: z.array(z.string()),
    }),
  ),
  isRunning: z.boolean(),
  /** Why the queue stopped before its end. Null while it runs and after a normal end. */
  stop: z.object({ failure: failureSchema, message: z.string() }).nullable(),
})
export type QueueState = z.infer<typeof queueState>

const queueAddReply = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), queue: queueState }),
  z.object({ ok: z.literal(false), message: z.string() }),
])
export type QueueAddReply = z.infer<typeof queueAddReply>

const queueAddLinksReply = z.object({
  queue: queueState,
  added: z.number(),
  /** How many were in the queue already. */
  repeated: z.number(),
})
export type QueueAddLinksReply = z.infer<typeof queueAddLinksReply>

const queueSaveReply = z.object({
  queue: queueState,
  /** 'waiting' behind another download. 'present' when it was started before this request. */
  outcome: z.enum(['started', 'waiting', 'present']),
})
export type QueueSaveReply = z.infer<typeof queueSaveReply>

const unfinishedList = z.array(
  z.object({
    id: z.number().int().positive(),
    videoId: z.string(),
    title: z.string(),
    quality: qualityChoiceSchema,
    subtitles: subtitleChoiceSchema.optional(),
    /** What its files take up on the drive. */
    bytes: z.number(),
  }),
)
export type UnfinishedList = z.infer<typeof unfinishedList>

const historyId = z.number().int().positive()
const historyList = z.array(
  z.object({
    id: historyId,
    videoId: z.string(),
    title: z.string(),
    quality: qualityChoiceSchema,
    file: z.string(),
    /** In milliseconds. */
    finishedAt: z.number(),
    /** The file is not where it was saved. */
    isMissing: z.boolean(),
  }),
)
export type HistoryList = z.infer<typeof historyList>

const engineName = z.enum(['yt-dlp', 'deno'])
/** Which versions of yt-dlp are used: the tested ones, or those with the newest repairs. */
const engineChannel = z.enum(['stable', 'preview'])
export type EngineChannel = z.infer<typeof engineChannel>

const engineStatus = z.object({
  engines: z.array(
    z.object({
      name: engineName,
      installed: z.string(),
      /** A newer version that can be installed. */
      update: z.string().nullable(),
      /** The version used before, which the user can go back to. */
      previous: z.string().nullable(),
    }),
  ),
  /** The kind of the yt-dlp version in use. */
  channel: engineChannel,
  isChecking: z.boolean(),
  /** When the last complete check ended, in milliseconds. */
  checkedAt: z.number().nullable(),
  problem: z.string().nullable(),
})
export type EngineStatus = z.infer<typeof engineStatus>

const sessionReply = z.object({
  isSaved: z.boolean(),
  /** True when this request saved a new sign-in. */
  isAdded: z.boolean(),
  problem: z.string().nullable(),
})
export type SessionReply = z.infer<typeof sessionReply>

const extensionBrowser = z.enum(['chrome', 'firefox'])
export type ExtensionBrowser = z.infer<typeof extensionBrowser>

const licenceName = z.enum([
  'grabmux',
  'yt-dlp',
  'deno',
  'quickjs',
  'python',
  'ffmpeg',
  'packages',
  'chromium',
])
export type LicenceName = z.infer<typeof licenceName>

const about = z.object({
  version: z.string(),
  programs: z.array(
    z.object({
      name: z.enum(['yt-dlp', 'deno', 'quickjs', 'python', 'ffmpeg']),
      title: z.string(),
      version: z.string(),
      licence: z.string(),
    }),
  ),
})
export type About = z.infer<typeof about>

const appUpdateStatus = z.object({
  installed: z.string(),
  /** A newer version of Grabmux, if one was found. */
  update: z.string().nullable(),
  /** Percent, only while it is being downloaded. */
  progress: z.number().nullable(),
  isReady: z.boolean(),
  checkedAt: z.number().nullable(),
  problem: z.string().nullable(),
})
export type AppUpdateStatus = z.infer<typeof appUpdateStatus>

/** Each request with the message it accepts and the answer it gives. */
export const requests = {
  'link:check': { input: z.strictObject({ text: pastedText }), output: linkReply },
  /** The video that another program asked Grabmux to show. Answers with each one only once. */
  'link:take': { input: z.undefined(), output: z.string().nullable() },
  'video:details': { input: z.strictObject({ text: pastedText }), output: detailsReply },
  'download:start': { input: downloadChoice, output: startReply },
  'download:cancel': {
    input: z.strictObject({ jobId, keepPartialFiles: z.boolean() }),
    output: z.null(),
  },
  'download:merge-again': { input: z.strictObject({ jobId }), output: startReply },
  /** Deletes the streams that were kept for merging again. */
  'download:delete-files': { input: z.strictObject({ jobId }), output: z.null() },
  'queue:get': { input: z.undefined(), output: queueState },
  /** Adds the video whose details were read last. */
  'queue:add': { input: downloadChoice, output: queueAddReply },
  /**
   * Adds videos that were not read yet, with the quality and format from Settings. A video
   * that already waits in the queue is not added again.
   */
  'queue:add-links': {
    input: z.strictObject({ links: z.array(z.string().max(200)).min(1).max(MAX_LINKS) }),
    output: queueAddLinksReply,
  },
  /**
   * Saves one video that may still be being read, with the quality and format from Settings.
   * Other videos that wait and were not started by the user keep waiting.
   */
  'queue:save-link': {
    input: z.strictObject({ link: z.string().max(200) }),
    output: queueSaveReply,
  },
  /** Starts the waiting downloads, or goes on after the queue stopped. */
  'queue:start': { input: z.undefined(), output: queueState },
  /** Changes places with the waiting download before or after it. */
  'queue:move': {
    input: z.strictObject({ id: queueId, to: z.enum(['up', 'down']) }),
    output: queueState,
  },
  /** Takes out a download that is not running. */
  'queue:remove': { input: z.strictObject({ id: queueId }), output: queueState },
  /**
   * Lets a failed download wait again with the same choices. It starts at once if nothing
   * else is waiting.
   */
  'queue:retry': { input: z.strictObject({ id: queueId }), output: queueState },
  /** Stops the running download and takes it out. The queue goes on with the next one. */
  'queue:cancel': {
    input: z.strictObject({ id: queueId, keepPartialFiles: z.boolean() }),
    output: queueState,
  },
  /**
   * Downloads that stopped before the end and are neither running nor in the queue.
   * Starting one again with the same quality goes on from its files.
   */
  'unfinished:get': { input: z.undefined(), output: unfinishedList },
  /** Deletes the partial files of one of them. */
  'unfinished:delete': {
    input: z.strictObject({ id: z.number().int().positive() }),
    output: unfinishedList,
  },
  /** Saved videos, newest first. */
  'history:get': { input: z.undefined(), output: historyList },
  /** Answers with a problem or null. */
  'history:open': {
    input: z.strictObject({ id: historyId, action: z.enum(['open', 'show']) }),
    output: z.string().nullable(),
  },
  /** These two change only the list. No video is deleted. */
  'history:remove': { input: z.strictObject({ id: historyId }), output: historyList },
  'history:clear': { input: z.undefined(), output: historyList },
  /** Works only for files saved since the app was opened. Answers with a problem or null. */
  'download:open': {
    input: z.strictObject({ jobId, action: z.enum(['open', 'show']) }),
    output: z.string().nullable(),
  },
  /** Works only for logs named in a failure. Answers with a problem or null. */
  'log:show': {
    input: z.strictObject({ log: z.string().max(200), action: z.enum(['open', 'copy']) }),
    output: z.string().nullable(),
  },
  /** Text only, and only when the user presses Paste. */
  'clipboard:read': { input: z.undefined(), output: z.string().max(MAX_CLIPBOARD) },
  /**
   * The video link that the user copied in another app, for when Grabmux comes to the front. Null
   * when there is none, when it was offered before, and when the user does not want this.
   */
  'clipboard:take-link': { input: z.undefined(), output: z.string().nullable() },
  'settings:get': { input: z.undefined(), output: settingsReply },
  'settings:set': {
    input: settingsSchema.omit({ saveFolder: true }).partial().strict(),
    output: settingsReply,
  },
  /** The saved small picture of a video in the queue or the history, as an address. */
  'picture:get': {
    input: z.strictObject({ videoId: z.string().min(1).max(64) }),
    output: z.string().nullable(),
  },
  'about:get': { input: z.undefined(), output: about },
  /** Opens a text that came with the app. Answers with a problem or null. */
  'licence:open': { input: z.strictObject({ name: licenceName }), output: z.string().nullable() },
  'app-update:get': { input: z.undefined(), output: appUpdateStatus },
  'app-update:check': { input: z.undefined(), output: appUpdateStatus },
  'app-update:download': { input: z.undefined(), output: appUpdateStatus },
  /** Restarts Grabmux, unless a video is being downloaded. */
  'app-update:install': { input: z.undefined(), output: appUpdateStatus },
  'engines:get': { input: z.undefined(), output: engineStatus },
  'engines:check': { input: z.undefined(), output: engineStatus },
  /** Installs what the last check found. The page cannot name a file or address. */
  'engines:install': { input: z.undefined(), output: engineStatus },
  'engines:use-previous': { input: z.strictObject({ name: engineName }), output: engineStatus },
  /** Installs the newest preview of yt-dlp, or goes back to the stable version. */
  'engines:use-channel': {
    input: z.strictObject({ channel: engineChannel }),
    output: engineStatus,
  },
  /** The optional YouTube sign-in. Its content never reaches the page. */
  'session:get': { input: z.undefined(), output: sessionReply },
  /** Opens the Windows file picker. */
  'session:add': { input: z.undefined(), output: sessionReply },
  'session:delete': { input: z.undefined(), output: sessionReply },
  /** A problem that everyone has at the moment. Asked at the start and after a failure. */
  'outage:get': { input: z.undefined(), output: outageNewsSchema.nullable() },
  /** Does not show this one at the top again. */
  'outage:close': { input: z.strictObject({ id: z.string().max(40) }), output: z.null() },
  /** Opens the feedback form in the user's browser. Answers with a problem or null. */
  'feedback:open': { input: z.undefined(), output: z.string().nullable() },
  /** The same for the form without an account. The page offers it only when there is one. */
  'report:open': { input: z.undefined(), output: z.string().nullable() },
  /** Opens an extension's page in the user's browser. Answers with a problem or null. */
  'session:open-extension': {
    input: z.strictObject({ browser: extensionBrowser }),
    output: z.string().nullable(),
  },
  /** Opens the Windows folder picker. The page never names a folder itself. */
  'folder:choose': { input: z.undefined(), output: settingsReply },
} as const

export type RequestName = keyof typeof requests
export type RequestInput<N extends RequestName> = z.infer<(typeof requests)[N]['input']>
export type RequestOutput<N extends RequestName> = z.infer<(typeof requests)[N]['output']>

export const progressSchema = z.object({
  step: z.enum(['video', 'audio', 'merging', 'checking', 'subtitles']),
  /** For the whole job. Null while the size is unknown. */
  percent: z.number().min(0).max(100).nullable(),
  /** For the picture or the sound alone, while its size is known. */
  streamPercent: z.number().min(0).max(100).optional(),
  bytesPerSecond: z.number().nullable(),
  secondsLeft: z.number().nullable(),
  /** Set while waiting to connect again after the connection was lost. */
  retry: z.object({ attempt: z.number(), of: z.number() }).optional(),
  /** Why the files of an earlier attempt could not be used. */
  restarted: z.enum(['changed', 'damaged']).optional(),
})
export type Progress = z.infer<typeof progressSchema>
export type RestartReason = NonNullable<Progress['restarted']>
export type DownloadStep = Progress['step']

export const downloadEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('progress'), jobId, progress: progressSchema }),
  z.object({
    type: z.literal('finished'),
    jobId,
    file: z.string(),
    bytes: z.number(),
    /** Only if subtitles were chosen. */
    subtitles: subtitleResultSchema.optional(),
  }),
  z.object({ type: z.literal('cancelled'), jobId }),
  z.object({
    type: z.literal('failed'),
    jobId,
    failure: failureSchema,
    /** True when starting the same download again goes on from where it stopped. */
    canResume: z.boolean(),
    /** True when both streams were kept, so joining them can be tried again. */
    canMergeAgain: z.boolean(),
  }),
])
export type DownloadEvent = z.infer<typeof downloadEventSchema>

export type NoticePage = 'download' | 'queue'

/** What the preload script puts on window.grabmux. */
export interface GrabmuxApi {
  checkLink(text: string): Promise<RequestOutput<'link:check'>>
  takeLink(): Promise<string | null>
  readDetails(text: string): Promise<DetailsReply>
  startDownload(input: RequestInput<'download:start'>): Promise<StartReply>
  cancelDownload(input: RequestInput<'download:cancel'>): Promise<null>
  mergeAgain(input: RequestInput<'download:merge-again'>): Promise<StartReply>
  deleteFiles(input: RequestInput<'download:delete-files'>): Promise<null>
  getQueue(): Promise<QueueState>
  addToQueue(input: RequestInput<'queue:add'>): Promise<QueueAddReply>
  addLinksToQueue(input: RequestInput<'queue:add-links'>): Promise<QueueAddLinksReply>
  saveLink(input: RequestInput<'queue:save-link'>): Promise<QueueSaveReply>
  startQueue(): Promise<QueueState>
  moveInQueue(input: RequestInput<'queue:move'>): Promise<QueueState>
  removeFromQueue(input: RequestInput<'queue:remove'>): Promise<QueueState>
  retryInQueue(input: RequestInput<'queue:retry'>): Promise<QueueState>
  cancelInQueue(input: RequestInput<'queue:cancel'>): Promise<QueueState>
  getUnfinished(): Promise<UnfinishedList>
  deleteUnfinished(input: RequestInput<'unfinished:delete'>): Promise<UnfinishedList>
  getHistory(): Promise<HistoryList>
  openFromHistory(input: RequestInput<'history:open'>): Promise<string | null>
  removeFromHistory(input: RequestInput<'history:remove'>): Promise<HistoryList>
  clearHistory(): Promise<HistoryList>
  getPicture(input: RequestInput<'picture:get'>): Promise<string | null>
  openDownload(input: RequestInput<'download:open'>): Promise<string | null>
  showLog(input: RequestInput<'log:show'>): Promise<string | null>
  readClipboard(): Promise<string>
  takeCopiedLink(): Promise<string | null>
  getSettings(): Promise<SettingsReply>
  setSettings(input: RequestInput<'settings:set'>): Promise<SettingsReply>
  getAbout(): Promise<About>
  openLicence(input: RequestInput<'licence:open'>): Promise<string | null>
  getAppUpdate(): Promise<AppUpdateStatus>
  checkAppUpdate(): Promise<AppUpdateStatus>
  downloadAppUpdate(): Promise<AppUpdateStatus>
  installAppUpdate(): Promise<AppUpdateStatus>
  getEngines(): Promise<EngineStatus>
  checkEngines(): Promise<EngineStatus>
  installEngines(): Promise<EngineStatus>
  usePreviousEngine(input: RequestInput<'engines:use-previous'>): Promise<EngineStatus>
  useEngineChannel(input: RequestInput<'engines:use-channel'>): Promise<EngineStatus>
  getSession(): Promise<SessionReply>
  addSession(): Promise<SessionReply>
  deleteSession(): Promise<SessionReply>
  getOutage(): Promise<OutageNews | null>
  closeOutage(input: RequestInput<'outage:close'>): Promise<null>
  openFeedback(): Promise<string | null>
  openReport(): Promise<string | null>
  openExtension(input: RequestInput<'session:open-extension'>): Promise<string | null>
  chooseSaveFolder(): Promise<SettingsReply>
  /** Returns a function that stops listening. */
  onDownloadEvent(listener: (event: DownloadEvent) => void): () => void
  /** Reports the whole queue after every change. Returns a function that stops listening. */
  onQueueChange(listener: (queue: QueueState) => void): () => void
  /** Says that takeLink has a new link. Returns a function that stops listening. */
  onLinkWaiting(listener: () => void): () => void
  /** Names the page to show. Returns a function that stops listening. */
  onOpenPage(listener: (page: NoticePage) => void): () => void
}
