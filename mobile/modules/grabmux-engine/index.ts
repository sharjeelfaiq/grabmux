import { requireNativeModule, type NativeModule } from 'expo'

export interface FileState {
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

type Events = {
  onOutput: (event: { id: number; source: 'stdout' | 'stderr'; lines: string[] }) => void
  /** The code is 137 or -9 for a program that was stopped. */
  onExit: (event: { id: number; code: number }) => void
}

declare class GrabmuxEngine extends NativeModule<Events> {
  prepare(): Promise<EnginePaths>
  start(id: number, program: string, args: readonly string[], folder: string | null): Promise<void>
  stop(id: number): Promise<void>
  /** Names of the app's programs that are running, for tests. */
  listPrograms(): Promise<string[]>

  folders(): { files: string; cache: string; work: string }
  stat(path: string): Promise<FileState | null>
  list(path: string): Promise<string[]>
  readText(path: string): Promise<string>
  writeText(path: string, text: string, append: boolean): Promise<void>
  makeFolder(path: string): Promise<void>
  move(from: string, to: string): Promise<void>
  copy(from: string, to: string): Promise<void>
  remove(path: string): Promise<void>
  cut(path: string, bytes: number): Promise<void>
  freeBytes(path: string): Promise<number>
  sha256(path: string): Promise<string>
  /** The length of a file without the zeros at its end. */
  endOfData(path: string): Promise<number>

  saveToDownloads(
    source: string,
    name: string,
    type: string,
  ): Promise<{ uri: string; name: string }>
}

export default requireNativeModule<GrabmuxEngine>('GrabmuxEngine')
