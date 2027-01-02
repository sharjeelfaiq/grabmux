import type { z } from 'zod'
import type { Health } from '@shared/facts/problems/health'
import { videoRequests, type DetailsReply, type Video } from './messages/videos'
import { keptListRequests, type KeptList, type LookReply } from './messages/kept-lists'
import { listRequests, type ListPart, type ListReply, type ListVideoReply } from './messages/lists'
import { searchRequests, type SearchReply } from './messages/search'
import {
  downloadRequests,
  type DownloadEvent,
  type StartReply,
  type UnfinishedList,
} from './messages/downloads'
import {
  queueRequests,
  type QueueAddLinksReply,
  type QueueAddReply,
  type QueueChangeReply,
  type QueueSaveReply,
  type QueueState,
} from './messages/queue'
import { savedVideoRequests } from './messages/saved-videos'
import {
  backupRequests,
  type BackupAddReply,
  type BackupOpenReply,
  type BackupSaveReply,
} from './messages/backup'
import { linkFileRequests, type LinkFileReply, type SaveLinksReply } from './messages/link-files'
import { connectionRequests, type ProxyReply } from './messages/connection'
import { settingsRequests, type SettingsReply } from './messages/settings'
import type { DeviceSounds } from './messages/sounds'
import { updateRequests, type AppUpdateStatus, type EngineStatus } from './messages/updates'
import { sessionRequests, type SessionReply } from './messages/session'
import { sponsorRequests, type SponsorReply } from './messages/sponsors'
import { aboutRequests, type About } from './messages/about'
import { aiRequests } from './messages/ai-apps'
import { terminalRequests } from './messages/terminal'
import { guideRequests } from './messages/guide'
import { usageRequests, type UsageApi } from './messages/usage/requests'
import { collectionRequests } from './messages/collections'
import { sendRequests, type SendDevices, type SendState } from './messages/send'
import { keptTextRequests } from './messages/kept-texts'
import { videoTextRequests } from './messages/video-text'
import type { FunctionId } from '@shared/facts/app/functions'
import type { Hint } from '@shared/facts/guide/hints'
import type { ChannelTab } from '@shared/facts/lists/list-link'
import type { OutageNews } from '@shared/facts/problems/outage'
import type { ProgramsApi } from './programs-api'
import type { SavedApi } from './saved-api'
import type { TextApi } from './text-api'
import type { Sound } from '@shared/facts/app/sounds'

// What the window and the backend say to each other. Each subject has a file in messages/.

export * from './events'
export * from './messages/videos'
export * from './messages/lists'
export * from './messages/kept-lists'
export * from './messages/search'
export * from './messages/downloads'
export * from './messages/queue'
export * from './messages/saved-videos'
export * from './messages/settings'
export * from './messages/sounds'
export * from './messages/backup'
export * from './messages/link-files'
export * from './messages/connection'
export * from './messages/updates'
export * from './messages/session'
export * from './messages/sponsors'
export * from './messages/about'
export * from './messages/ai-apps'
export * from './messages/terminal'
export * from './messages/send'
export * from './messages/collections'
export * from './messages/video-text'
export * from './messages/kept-texts'

/** Each request with its message and its answer. */
export const requests = {
  ...videoRequests,
  ...listRequests,
  ...keptListRequests,
  ...searchRequests,
  ...downloadRequests,
  ...queueRequests,
  ...savedVideoRequests,
  ...settingsRequests,
  ...backupRequests,
  ...linkFileRequests,
  ...sendRequests,
  ...collectionRequests,
  ...videoTextRequests,
  ...keptTextRequests,
  ...connectionRequests,
  ...updateRequests,
  ...sessionRequests,
  ...sponsorRequests,
  ...aboutRequests,
  ...aiRequests,
  ...terminalRequests,
  ...guideRequests,
  ...usageRequests,
} as const

export type RequestName = keyof typeof requests
export type RequestInput<N extends RequestName> = z.infer<(typeof requests)[N]['input']>
export type RequestOutput<N extends RequestName> = z.infer<(typeof requests)[N]['output']>

export type NoticePage = 'download' | 'queue'

/** What is on window.grabmux. */
export interface GrabmuxApi extends SavedApi, TextApi, ProgramsApi, UsageApi {
  takeLink(): Promise<string | null>
  copyLink(input: RequestInput<'link:copy'>): Promise<string | null>
  openLinkFile(): Promise<LinkFileReply>
  takeLinkFile(): Promise<LinkFileReply>
  saveLinks(input: RequestInput<'links:save'>): Promise<SaveLinksReply>
  readDetails(
    text: string,
    how?: Omit<RequestInput<'video:details'>, 'text'>,
  ): Promise<DetailsReply>
  /** How the file of a video would be called. */
  fileNameOf(input: RequestInput<'video:file-name'>): Promise<string | null>
  forgetBotCheck(input: RequestInput<'bot-check:forget'>): Promise<null>
  remindOfQueue(input: RequestInput<'queue:remind'>): Promise<QueueState>
  endCutOff(input: RequestInput<'queue:cut-off'>): Promise<QueueState>
  openList(input: RequestInput<'list:open'>): Promise<ListReply>
  channelTabs(input: RequestInput<'list:tabs'>): Promise<ChannelTab[]>
  moreOfList(input: RequestInput<'list:more'>): Promise<ListPart>
  readListVideo(input: RequestInput<'list:read-video'>): Promise<ListVideoReply>
  checkSpace(input: RequestInput<'list:space'>): Promise<string | null>
  closeList(): Promise<null>
  getKeptLists(): Promise<KeptList[]>
  keepList(input: RequestInput<'kept:add'>): Promise<KeptList[]>
  changeKeptList(input: RequestInput<'kept:change'>): Promise<KeptList[]>
  pauseKeptList(input: RequestInput<'kept:pause'>): Promise<KeptList[]>
  removeKeptList(input: RequestInput<'kept:remove'>): Promise<KeptList[]>
  lookForNew(input: RequestInput<'kept:look'>): Promise<LookReply>
  stopLooking(): Promise<null>
  showNew(input: RequestInput<'kept:show'>): Promise<ListReply>
  skipNew(input: RequestInput<'kept:skip'>): Promise<KeptList[]>
  search(input: RequestInput<'search:start'>): Promise<SearchReply>
  stopSearch(): Promise<null>
  startDownload(input: RequestInput<'download:start'>): Promise<StartReply>
  cancelDownload(input: RequestInput<'download:cancel'>): Promise<null>
  finishRecording(input: RequestInput<'download:finish'>): Promise<null>
  liftSpeedLimit(input: RequestInput<'download:lift-limit'>): Promise<null>
  mergeAgain(input: RequestInput<'download:merge-again'>): Promise<StartReply>
  deleteFiles(input: RequestInput<'download:delete-files'>): Promise<null>
  getQueue(): Promise<QueueState>
  addToQueue(input: RequestInput<'queue:add'>): Promise<QueueAddReply>
  addPostToQueue(input: RequestInput<'queue:add-post'>): Promise<QueueAddReply>
  addListToQueue(input: RequestInput<'queue:add-list'>): Promise<QueueAddLinksReply>
  addLinksToQueue(input: RequestInput<'queue:add-links'>): Promise<QueueAddLinksReply>
  saveLink(input: RequestInput<'queue:save-link'>): Promise<QueueSaveReply>
  startQueue(): Promise<QueueState>
  scheduleQueue(input: RequestInput<'queue:schedule'>): Promise<QueueState>
  /** Answers with a problem or null. */
  waitForPlanned(input: RequestInput<'planned:add'>): Promise<string | null>
  removePlanned(input: RequestInput<'planned:remove'>): Promise<null>
  allowData(input: RequestInput<'queue:allow-data'>): Promise<QueueState>
  moveInQueue(input: RequestInput<'queue:move'>): Promise<QueueState>
  changeGroup(input: RequestInput<'queue:group'>): Promise<QueueState>
  getQueuedVideo(input: RequestInput<'queue:video'>): Promise<Video | null>
  changeInQueue(input: RequestInput<'queue:change'>): Promise<QueueChangeReply>
  restoreQueue(): Promise<QueueState>
  removeFromQueue(input: RequestInput<'queue:remove'>): Promise<QueueState>
  retryInQueue(input: RequestInput<'queue:retry'>): Promise<QueueState>
  cancelInQueue(input: RequestInput<'queue:cancel'>): Promise<QueueState>
  getUnfinished(): Promise<UnfinishedList>
  saveRecording(input: RequestInput<'unfinished:save'>): Promise<StartReply>
  deleteUnfinished(input: RequestInput<'unfinished:delete'>): Promise<UnfinishedList>
  getPicture(input: RequestInput<'picture:get'>): Promise<string | null>
  openDownload(input: RequestInput<'download:open'>): Promise<string | null>
  showLog(input: RequestInput<'log:show'>): Promise<string | null>
  readClipboard(): Promise<string>
  takeCopiedLink(): Promise<string | null>
  getSettings(): Promise<SettingsReply>
  setSettings(input: RequestInput<'settings:set'>): Promise<SettingsReply>
  lookAtSounds(): Promise<DeviceSounds>
  chooseSound(input: RequestInput<'sounds:choose'>): Promise<SettingsReply>
  /** Says what the user did, as far as a hint depends on it. Answers with the hint that fits now. */
  noteForHints(input: RequestInput<'guide:note'>): Promise<Hint | null>
  getHint(): Promise<Hint | null>
  hintShown(input: RequestInput<'guide:shown'>): Promise<null>
  endHint(input: RequestInput<'guide:end'>): Promise<null>
  getNews(): Promise<FunctionId[]>
  newsSeen(): Promise<null>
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
  getProxy(): Promise<ProxyReply>
  saveProxy(input: RequestInput<'proxy:save'>): Promise<ProxyReply>
  deleteProxy(): Promise<ProxyReply>
  testConnection(): Promise<RequestOutput<'connection:test'>>
  getSession(): Promise<SessionReply>
  addSession(input: RequestInput<'session:add'>): Promise<SessionReply>
  deleteSignInFile(): Promise<string | null>
  deleteSession(input: RequestInput<'session:delete'>): Promise<SessionReply>
  findSponsors(input: RequestInput<'sponsors:find'>): Promise<SponsorReply>
  getOutage(): Promise<OutageNews | null>
  closeOutage(input: RequestInput<'outage:close'>): Promise<null>
  openFeedback(): Promise<string | null>
  openWebsite(input: RequestInput<'website:open'>): Promise<string | null>
  openReport(): Promise<string | null>
  noteCrash(input: RequestInput<'crash:note'>): Promise<null>
  getHealth(): Promise<Health>
  copyCrashes(): Promise<null>
  copyForFriend(): Promise<null>
  copyAppsAddress(): Promise<null>
  openExtension(input: RequestInput<'session:open-extension'>): Promise<string | null>
  saveBackup(input: RequestInput<'backup:save'>): Promise<BackupSaveReply>
  openBackup(): Promise<BackupOpenReply>
  addBackupVideos(): Promise<BackupAddReply>
  chooseSaveFolder(): Promise<SettingsReply>
  resetSaveFolder(): Promise<SettingsReply>
  /** Returns a function that stops listening. */
  onDownloadEvent(listener: (event: DownloadEvent) => void): () => void
  /** Reports the whole queue. Returns a function that stops listening. */
  onQueueChange(listener: (queue: QueueState) => void): () => void
  /** Says that takeLink has a new link. Returns a function that stops listening. */
  onLinkWaiting(listener: () => void): () => void
  /** Names the page to show. Returns a function that stops listening. */
  onOpenPage(listener: (page: NoticePage) => void): () => void
  /** Starts to listen on a PC, and to look for the PC on a phone. */
  openSending(input: RequestInput<'send:open'>): Promise<SendState>
  answerSending(input: RequestInput<'send:answer'>): Promise<null>
  closeSending(): Promise<null>
  getDevices(): Promise<SendDevices>
  forgetDevice(input: RequestInput<'send:forget'>): Promise<SendDevices>
  /** Reports each step. Answers with a function that stops it. */
  onSending(listener: (state: SendState) => void): () => void
  /** On Windows the page plays the sounds. */
  onSound(listener: (sound: Sound) => void): () => void
}
