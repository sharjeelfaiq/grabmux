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

/** Prepares the programs once, and again after one of them was replaced. */
export function keepPrograms(prepare: () => Promise<Programs>) {
  let programs: Promise<Programs> | undefined
  return {
    load: (): Promise<Programs> => {
      // A failed start is tried again on the next request.
      programs ??= prepare().catch((error: unknown) => {
        programs = undefined
        throw error
      })
      return programs
    },
    /** The next request looks up the programs again and finds the new one. */
    lookAgainAfter: async (change: Promise<void>): Promise<void> => {
      await change
      programs = undefined
    },
  }
}
