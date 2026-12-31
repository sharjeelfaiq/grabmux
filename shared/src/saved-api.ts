import type {
  BackupWorkState,
  Collection,
  DriveFolder,
  FailedList,
  HistoryList,
  RememberedList,
  RequestInput,
  RestoreReply,
  SettingsReply,
} from './api'
import type { SaidLine, SavedTrack } from './facts/text/said-lines'

/** One whose files are still there. */
export interface NotDeleted {
  id: number
  problem: string
}

/** The part of window.grabmux about saved videos. */
export interface SavedApi {
  getHistory(): Promise<HistoryList>
  openFromHistory(input: RequestInput<'history:open'>): Promise<string | null>
  removeFromHistory(input: RequestInput<'history:remove'>): Promise<HistoryList>
  /** Answers with those that stay, and why. */
  deleteSavedFiles(input: RequestInput<'history:delete-files'>): Promise<NotDeleted[]>
  /** Answers with a problem or null. */
  openSeveral(input: RequestInput<'history:open-several'>): Promise<string | null>
  /** Answers with a problem or null. */
  renameSaved(input: RequestInput<'history:rename'>): Promise<string | null>
  clearHistory(): Promise<HistoryList>
  keepPlace(input: RequestInput<'history:place'>): Promise<null>
  getSavedSubtitles(input: RequestInput<'subtitles:saved'>): Promise<SavedTrack[]>
  /** Null if they cannot be read. */
  getSubtitleLines(input: RequestInput<'subtitles:lines'>): Promise<SaidLine[] | null>
  getCollections(): Promise<Collection[]>
  changeCollections(input: RequestInput<'collections:change'>): Promise<Collection[]>
  getRemembered(): Promise<RememberedList>
  openRemembered(input: RequestInput<'remembered:open'>): Promise<string | null>
  clearRemembered(): Promise<RememberedList>
  getFailed(): Promise<FailedList>
  removeFailed(input: RequestInput<'failed:remove'>): Promise<FailedList>
  countFailedAgain(): Promise<number>
  tryFailedAgain(input: RequestInput<'failed:try-again'>): Promise<null>
  retryFailed(input: RequestInput<'failed:retry'>): Promise<boolean>
  restoreHistory(): Promise<HistoryList>
  forgetRemoved(input: RequestInput<'removed:forget'>): Promise<null>
  getBackupWork(): Promise<BackupWorkState>
  chooseBackupFolder(input: RequestInput<'backup:choose-folder'>): Promise<BackupWorkState>
  startBackup(): Promise<BackupWorkState>
  stopBackup(): Promise<BackupWorkState>
  openRestore(input: RequestInput<'restore:open'>): Promise<RestoreReply>
  startRestore(): Promise<BackupWorkState>
  findDrive(): Promise<DriveFolder | null>
  saveInDrive(): Promise<SettingsReply>
}
