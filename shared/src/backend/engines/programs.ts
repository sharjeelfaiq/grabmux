import type { EngineStatus } from '@shared/api'

/** Programs that can be replaced without a new version of Grabmux. */
export type UpdatableEngine = EngineStatus['engines'][number]['name']

export interface Program {
  path: string
  version: string
  /** Placed before every other option. Used by tests to replace YouTube with local files. */
  leadingArgs?: readonly string[]
  /** Where yt-dlp may keep what it needs again. Without it, nothing is kept. */
  cacheFolder?: string
}

export interface Programs {
  ytDlp: Program
  /** Runs the JavaScript of YouTube's player for yt-dlp. */
  js: Program
  ffmpeg: Program
  ffprobe: Program
}

/** Thrown when an engine runs but does not do its job, or does not run at all. */
export class SelfTestError extends Error {}
