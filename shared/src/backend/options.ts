import type {
  About,
  AiSetup,
  TerminalSetup,
  CopiedLinks,
  DownloadEvent,
  LicenceName,
  QueueState,
} from '@shared/api'
import type { Crashes } from '@shared/backend/problems/crashes'
import type { CutOff } from '@shared/messages/cut-off'
import type { Sound } from '@shared/facts/app/sounds'
import type { AppUpdates } from '@shared/backend/app/app-updates'
import type { WatchConnection } from '@shared/backend/internet/connection'
import type { FailedStore } from './database/failed'
import type { HistoryStore } from './database/history'
import type { KeptListStore } from './database/kept-lists'
import type { PictureStore } from './database/pictures'
import type { Picture } from '@shared/backend/files/fetch-picture'
import type { SettingsStore } from './database/settings'
import type { TextStore } from './database/texts'
import type { UnfinishedStore } from './database/unfinished'
import type { Programs } from './engines/programs'
import type { Renewal } from './engines/renewal'
import type { EngineUpdates } from './engines/updates'
import type { Notice } from '@shared/backend/app/notices'
import type { DriveFolder, Settings } from '@shared/messages/settings'
import type { OutageNotice } from '@shared/backend/problems/outage-notice'
import type { OwnConnection } from '@shared/backend/internet/own-connection'
import type { QueueStore } from './queue/queue-store'
import type { SendingSides } from './send/sending'
import type { FoundFile } from '@shared/backend/settings/pair-files'
import type { Sessions } from '@shared/backend/sign-in/sessions'
import type { SponsorBlock } from '@shared/backend/parts/sponsor-block'

export interface EngineInfo {
  name: About['programs'][number]['name']
  title: string
  /** The version that came with Grabmux. */
  version: string
  licence: string
  /** Where the version in use is known. */
  program?: keyof Programs
}

/** Another file means that this one is not the one that Grabmux saved there. */
export type DeleteAnswer = 'deleted' | 'missing' | 'another' | 'refused'
/** Where it is now, or why it still has its old name. */
export type RenameAnswer = { file: string } | Exclude<DeleteAnswer, 'deleted'>

/** What each app gives to the backend. */
export interface PickedText {
  /** Of the file, with its ending. */
  name: string
  text: string
}

export interface HowToTell {
  sound: Sound | null
  /** Whether the user wants notifications. */
  mayShow: boolean
}

/** A file of the user, which Grabmux deletes only when they say so. */
export interface ChosenFile {
  path: string
  name: string
  /** Answers whether the file is gone. It never goes to the Recycle Bin, where others could find it. */
  delete: () => Promise<boolean>
  /** What the user can do if that does not work. */
  byHand: string
}

/** The files of a backup that the user has chosen. */
export interface BackupSource {
  files: readonly FoundFile[]
  /** Reads the file with this number. It fails beyond this many bytes. */
  readText: (index: number, most: number) => Promise<string>
  copy: (index: number, to: string, signal: AbortSignal) => Promise<void>
  /** False if none of it can be read any more. */
  isThere: () => Promise<boolean>
}

/** A folder for backups, on a system where Grabmux can write into any folder. */
export interface BackupTarget {
  /** The user chooses it. Null when they close the picker. */
  pick: (current: string | null) => Promise<string | null>
  /** Google Drive on this PC. Null if there is none. */
  findDrive: () => Promise<DriveFolder | null>
  /** The folder for a backup in it. */
  folderInDrive: () => Promise<string | null>
  /** Makes the folder in the one that the user has chosen. False if that one is not there. */
  prepare: (folder: string) => Promise<boolean>
  isThere: (folder: string) => Promise<boolean>
  /** Whether one of them is in the other, or both are the same. */
  overlaps: (folder: string, other: string) => Promise<boolean>
  /** Everything in it. It may stop after so many. */
  files: (folder: string, most: number, signal: AbortSignal) => Promise<FoundFile[]>
  readText: (folder: string, place: string, most: number) => Promise<string>
  /**
   * Copies a file to this place, or beside it under a free name, and answers with the place. Until it is complete, it
   * has a name that shows that. "moved" hears the size of each piece.
   */
  add: (
    from: string,
    folder: string,
    place: string,
    signal: AbortSignal,
    moved: (bytes: number) => void,
  ) => Promise<string>
  /** Replaces the list with this name, if there is one. */
  writeList: (folder: string, name: string, text: string) => Promise<void>
}

export interface BackendOptions {
  programs: () => Promise<Programs>
  settings: SettingsStore
  /** The proxy and IPv4. */
  connection: OwnConnection
  queue: QueueStore
  unfinished: UnfinishedStore
  history: HistoryStore
  /** What is said in the saved videos, and the words below them. */
  texts: TextStore
  failed: FailedStore
  /** Playlists and channels that the user keeps. */
  kept: KeptListStore
  pictures: PictureStore
  /** Gets the large picture of a video. Null when there is no usable one. */
  fetchCover: (videoId: string, addresses: readonly string[]) => Promise<Picture | null>
  /** Shows the window in light or dark colours. */
  applyTheme: (settings: Pick<Settings, 'theme' | 'wallpaperColours'>) => void
  /** Only where Grabmux can hear about a copied link at once. */
  applyCopiedLinks?: (choice: CopiedLinks) => void
  version: string
  appUpdates: AppUpdates
  /** Android asks the user first, and ends Grabmux itself if the answer is yes. */
  systemEndsApp?: boolean
  /** The programs that download videos, for the page About. */
  engines: readonly EngineInfo[]
  licenceFiles: Partial<Record<LicenceName, string>>
  updates: EngineUpdates
  /** The same without asking, while the user wants that. */
  renewal: Renewal
  sessions: Sessions
  /** To and from another device. The PC and the phone have different sides of it. */
  sending: SendingSides
  outage: OutageNotice
  sponsorBlock: SponsorBlock
  /** Shows the file picker of the system for a cookie file. Null when the user closes it. */
  pickSessionFile: () => Promise<ChosenFile | null>
  /** Writes a text where the user chooses. False when the user closes the picker. */
  saveText: (name: string, text: string) => Promise<boolean>
  /** Reads the text file that the user chooses. It fails with "too large" beyond this many bytes. */
  pickText: (ending: 'json' | 'txt', most: number) => Promise<PickedText | null>
  /** The text file that another app shared, once. Only on Android. */
  takeSharedText?: (most: number) => Promise<PickedText | null>
  /** Whole backups, with the files. */
  backup?: {
    /** The user chooses a backup. Null when they close the picker. */
    pickSource: () => Promise<BackupSource | null>
    keepAwake: (isBusy: boolean) => void
    target?: BackupTarget
  }
  /** Opens a file in its usual program. Answers with a problem, or ''. */
  openFile: (file: string) => Promise<string>
  /**
   * Whether the queue may start by itself now. On Android another app may be in front, and then only
   * its alarm can start work. It calls startPlanned.
   */
  mayStartQueue?: () => boolean
  /** Android reminds the user by itself when Grabmux is closed. */
  remindsWhenClosed?: boolean
  /** How Grabmux ended the last time, as far as the system tells it. */
  howEnded?: () => Promise<Pick<CutOff, 'at' | 'by'> | null>
  /** Android has opened Grabmux only for this. */
  isWoken?: boolean
  /** Deletes a file that Grabmux saved at this time. On Windows it goes to the Recycle Bin. */
  deleteFile: (file: string, savedAt: number) => Promise<DeleteAnswer>
  /** Gives such a file another name in its folder, and never one that another file has. */
  renameFile: (file: string, savedAt: number, name: string) => Promise<RenameAnswer>
  /** The files in the same folder whose names begin like the one of this file, without its ending. */
  filesBeside: (file: string) => Promise<{ file: string; name: string }[]>
  /** Reads one of them as text, if Grabmux saved it at this time and it has no more bytes. */
  readBeside: (file: string, savedAt: number, most: number) => Promise<string>
  /** Opens a web page in the user's browser. Only for addresses in Grabmux's own code, or after askToOpen. */
  openPage: (address: string) => Promise<void>
  /** Shows a web address that a stranger wrote, and answers whether the user wants to open it. */
  askToOpen: (address: string) => Promise<boolean>
  showInFolder: (file: string) => void
  /** Hands the file to the program that the user drags it to. Android has its Share button. */
  dragFiles?: (files: string[]) => Promise<void>
  /** The video that another program asked for. Null when there is none, or it was taken. */
  takeLink: () => string | null
  readClipboard: () => Promise<string>
  /** What another app copied since the last time. Null if there is nothing new. */
  readNewCopy: () => Promise<string | null>
  writeClipboard: (text: string) => Promise<void>
  /** Shows the folder picker of the system. Null when the user closes it. */
  pickFolder: (current: string) => Promise<string | null>
  /** What an AI app needs to start Grabmux. Only on Windows. */
  aiSetup?: AiSetup
  /** The setup file for Claude, which lies beside the app. */
  aiFile?: string
  /** What AI apps are saving now. */
  aiSaves?: { running: () => number; stop: () => Promise<void> }
  /** What Settings says about the command for the terminal. Only on Windows. */
  terminalSetup?: () => Promise<TerminalSetup>
  logFolder: string
  crashes: Crashes
  /** Folders that are deleted together with Grabmux, so no video may go there. */
  ownFolders: readonly string[]
  /** Used only while the user wants downloads to wait for a connection that costs no data. */
  watchConnection: WatchConnection
  /** Replaces the waiting times after a lost connection in tests. */
  retrySleep?: string
  /** Replaces the pause between two videos of one site in tests. */
  queuePauseMs?: number
  send: (event: DownloadEvent) => void
  sendQueue: (queue: QueueState) => void
  /** Hears whether there is work that the system must not interrupt by going to sleep. */
  keepAwake: (hasWork: boolean) => void
  /**
   * Tells the user outside the window that something has ended. While Grabmux is in front, the page says
   * it, and only the sound is played.
   */
  notify: (notice: Notice, how: HowToTell) => void
}
