import type { Sound } from '@shared/facts/app/sounds'
import { requireNativeModule, type NativeModule } from 'expo'
import type { NoticePress, NoticeVideo, SignState, WorkFacts } from './notices'

interface FileState {
  size: number
  isFile: boolean
  isFolder: boolean
  /** In milliseconds. */
  changedAt: number
}

/** Where the programs are that came with the app. */
export interface EnginePaths {
  python: string
  qjs: string
  ffmpeg: string
  ffprobe: string
  ytDlp: string
}

/** The name of a file, and the text in it. */
interface PickedText {
  name: string
  text: string
}

/** What opened the app: a link from another app, or a tap on a notification. */
export interface Opened {
  text?: string
  page?: string
  /** The address of a file that another app shared. */
  file?: string
}

/** Shortcuts.kt has a drawing for each of them. */
export type Shortcut = 'paste' | 'statuses' | 'downloading'

/** A photo or video that WhatsApp keeps of a status. */
export interface StatusFile {
  uri: string
  name: string
  type: string
  /** In milliseconds. */
  changedAt: number
}
export type StatusApp = 'com.whatsapp' | 'com.whatsapp.w4b'

type Events = {
  onOutput: (event: { id: number; source: 'stdout' | 'stderr'; lines: string[] }) => void
  /** The code is 137 or -9 for a program that was stopped. */
  onExit: (event: { id: number; code: number }) => void
  /** The user pressed the button on the notification. */
  onCancelWork: () => void
  onPauseWork: () => void
  /** Android allows this work no longer today. */
  onWorkTimeOver: () => void
  onOpened: (event: Opened) => void
  /** A line was pressed that belongs to the icon of the app. takeShortcut says which one. */
  onShortcut: () => void
  onDownloadBytes: (event: { target: string; bytes: number }) => void
  /** What downloads would use now. Only after watchConnection. */
  onConnection: (event: { connection: 'free' | 'costs-data' | 'none' }) => void
  onInstallProblem: (event: { problem: string }) => void
  /** It is time for the queue. Without an exact alarm, Android lets no work start behind other apps. */
  onAlarm: (event: { mayStart: boolean }) => void
  /** It is time for a reminder, and Grabmux decides what to show. */
  onReminder: () => void
  /** Only after watchHeadphones. */
  onHeadphonesOut: () => void
}

declare class GrabmuxEngine extends NativeModule<Events> {
  /** Repairing unpacks everything again. */
  prepare(repair: boolean): Promise<EnginePaths>
  start(
    id: number,
    program: string,
    args: readonly string[],
    folder: string | null,
    /** Added to the usual environment. */
    env: Readonly<Record<string, string>>,
    /** The address of a saved file that goes into the program. */
    input: string | null,
  ): Promise<void>
  stop(id: number): Promise<void>
  /** Names of the app's programs that are running, for tests. */
  listPrograms(): Promise<string[]>

  folders(): { files: string; cache: string; work: string }
  newId(): string
  stat(path: string): Promise<FileState | null>
  list(path: string): Promise<string[]>
  readText(path: string): Promise<string>
  writeText(path: string, text: string, append: boolean): Promise<void>
  /** Both as Base64. */
  readBytes(path: string): Promise<string>
  writeBytes(path: string, base64: string): Promise<void>
  makeFolder(path: string): Promise<void>
  move(from: string, to: string): Promise<void>
  copy(from: string, to: string): Promise<void>
  remove(path: string): Promise<void>
  /** The same at once, for the database. It is opened before anything can wait. */
  sizeNow(path: string): number | null
  moveNow(from: string, to: string): void
  copyNow(from: string, to: string): void
  removeNow(path: string): void
  cut(path: string, bytes: number): Promise<void>
  freeBytes(path: string): Promise<number>
  sha256(path: string): Promise<string>
  sha256OfText(text: string): Promise<string>
  /** The length of a file without the zeros at its end. */
  endOfData(path: string): Promise<number>
  readAsset(name: string): Promise<string>
  copyAsset(name: string, target: string): Promise<void>

  /** Encrypts with a key that never leaves the phone's key store. */
  writeSecret(path: string, text: string): Promise<void>
  readSecret(path: string): Promise<string>

  /** Without a folder, the video goes to Downloads. "inside" is a folder in it, which is made if needed. */
  saveVideo(
    source: string,
    folder: string | null,
    inside: string | null,
    name: string,
    type: string,
  ): Promise<{ uri: string; name: string }>
  /** Deletes a file that was just saved. False if it is still there. */
  takeBack(uri: string): Promise<boolean>
  savedBytes(uri: string): Promise<number | null>
  /** The same for many files, in their order. */
  /** The files in Downloads that this installation saved. */
  ownDownloads(): Promise<{ uri: string; name: string }[]>
  savedSizes(uris: string[]): Promise<(number | null)[]>
  /** Deletes a file that was saved at this time in milliseconds, unless it is another one now. */
  deleteSaved(uri: string, savedAt: number): Promise<'deleted' | 'missing' | 'another' | 'refused'>
  /** Gives such a file another name in its folder. It gets a number if another file is called so. */
  renameSaved(
    uri: string,
    savedAt: number,
    name: string,
  ): Promise<
    { state: 'renamed'; uri: string; name: string } | { state: 'missing' | 'another' | 'refused' }
  >
  /** The other files in the same folder whose names begin like this. */
  savedBeside(uri: string, start: string): Promise<{ uri: string; name: string }[]>
  /** Null for a file that Grabmux did not save at this time. It fails beyond this many bytes. */
  readSaved(uri: string, savedAt: number, most: number): Promise<string | null>
  /** In milliseconds. Only for files in Downloads. False elsewhere. */
  setFileDate(uri: string, date: number): Promise<boolean>
  /** Null if the folder is gone, or may not be used any more. */
  describeFolder(
    folder: string,
  ): Promise<{ name: string; path: string | null; freeBytes: number | null } | null>
  openVideo(uri: string, type: string): Promise<void>
  shareFiles(uris: string[], type: string): Promise<void>
  showFolder(folder: string | null): Promise<void>
  pickFolder(): Promise<string | null>
  /** Which of them are on this phone. */
  statusApps(): Promise<StatusApp[]>
  /**
   * The state "taken-back" means that the user or Android ended the access to the folder, and "failed"
   * that it could not be read this time.
   */
  listStatuses(
    app: StatusApp,
  ): Promise<
    | { state: 'not-chosen' | 'taken-back' | 'missing' | 'failed' }
    | { state: 'found'; items: StatusFile[] }
  >
  /** A small JPEG as Base64. */
  statusPicture(uri: string): Promise<string | null>
  /** Copies it unchanged. Without a folder, it goes to Downloads. */
  saveStatus(
    uri: string,
    folder: string | null,
    name: string,
    type: string,
  ): Promise<{ uri: string; name: string }>
  /** False for a folder that is not of this app, and null when the user chose none. */
  pickStatusFolder(app: StatusApp): Promise<boolean | null>
  /** Android's own clock for a time of the day, which is written like "02:30". Null when the user chose none. */
  pickTime(name: string, time: string): Promise<string | null>
  /** Whether the clock of this phone has 24 hours. */
  has24Hours(): boolean
  /** "path" is a copy, and "uri" is the file itself. */
  pickFile(): Promise<{ path: string; uri: string; name: string } | null>
  /** The text of a file that the user chooses. It fails with "too large" beyond this many bytes. */
  pickText(most: number): Promise<PickedText | null>
  /** The same for a file that another app shared. */
  readShared(address: string, most: number): Promise<PickedText>
  /** Writes a text to a new file where the user wants it. */
  saveText(name: string, text: string): Promise<true | null>

  startWork(facts: WorkFacts): Promise<void>
  updateWork(facts: WorkFacts): Promise<void>
  /** Of the video that is being saved, written as base64. It is seen with the next words. */
  showWorkPicture(picture: string | null): Promise<void>
  endWork(): Promise<void>
  /**
   * Calls onAlarm at this time in milliseconds, and opens the app for it. Null takes it back. The title is
   * shown while Grabmux works, and the reminder if Android does not let it.
   */
  setAlarm(
    at: number | null,
    title: string,
    reminder: string,
    body: string,
    sound: Sound | null,
  ): Promise<void>
  /**
   * Shows this notification at that time if Grabmux is closed, and calls onReminder otherwise. Null takes
   * it back.
   */
  setReminder(at: number | null, title: string, body: string, sound: Sound | null): Promise<void>
  /** A notification that stays while Grabmux waits for something. Null takes it away. */
  showWaiting(text: string | null): Promise<void>
  /** Whether an alarm has opened the app just now. */
  isWoken(): boolean
  /** How the app ended the last time. Null before Android 11, or if Android does not know. */
  lastEnd(): Promise<{ at: number; by: 'system' | 'crash' | 'unknown' } | null>
  /** Without the user's permission, Android is late and only reminds. */
  canStartOnTime(): Promise<boolean>
  /** Opens the page of Android that has this permission. */
  askToStartOnTime(): Promise<void>
  /** The sound belongs to a category of notifications, for which the user can choose another one. */
  notify(
    title: string,
    body: string,
    page: string,
    sound: Sound | null,
    video: NoticeVideo | null,
  ): Promise<void>
  /** Plays what the category has, without a notification. */
  playSound(sound: Sound): Promise<void>
  /** Android's page with the categories of the notifications and their sounds. */
  openNoticeSettings(): Promise<void>
  /** The sign in the status bar, and Android's page for it. */
  signState(): Promise<SignState>
  openSignSettings(): Promise<void>
  /** Tells the first state soon, and then each change, until it is called with false. */
  watchConnection(isWanted: boolean): Promise<void>
  /** Tells when headphones are pulled out, until it is called with false. */
  watchHeadphones(isWanted: boolean): Promise<void>
  /** The mode is "system", "none" or the kind of an own proxy: "http", "https" or "socks5". */
  setConnection(
    mode: string,
    host: string,
    port: number,
    user: string,
    password: string,
    onlyIPv4: boolean,
  ): Promise<void>
  /** The address of the proxy that Android uses for sites. */
  systemProxy(): Promise<string | null>
  /** Whether a site answers, and what is in the way if not. */
  reach(address: string): Promise<'yes' | 'no' | 'no-proxy' | 'proxy-login'>
  takeOpened(): Promise<Opened | null>
  /** The words of the lines that Android shows while the user holds the icon, by their names. */
  showShortcuts(words: Record<Shortcut, string>): Promise<void>
  /** The line that was pressed, or the button of a notification, once. */
  takeShortcut(): Promise<Shortcut | NoticePress | null>
  /** Only with it does Android let the app read what was copied. */
  hasFocus(): Promise<boolean>
  /** The text that another app copied since the last time, if it can hold a link. */
  readNewCopy(): Promise<string | null>

  /** Answers with the SHA-256 of what arrived. */
  download(address: string, target: string, maxBytes: number): Promise<string>
  /** Colours Android's own Back, Home and Recent buttons for the page behind them. */
  setButtonsForDark(isDark: boolean): Promise<void>
  /**
   * One light tap: a held finger has begun something, or letting go counts from here on. The third is the weakest one of
   * Android, for each step on the way.
   */
  feel(moment: 'hold' | 'pass' | 'step'): void
  /** Android asks the user. */
  install(file: string): Promise<void>
}

export default requireNativeModule<GrabmuxEngine>('GrabmuxEngine')
