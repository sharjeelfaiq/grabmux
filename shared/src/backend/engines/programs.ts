import type { EngineStatus } from '@shared/api'
import type { KeptPlayers } from './keep-player'

/** Programs that can be replaced without a new version of Grabmux. */
export type UpdatableEngine = EngineStatus['engines'][number]['name']

export interface Program {
  path: string
  version: string
  /** Placed before every other option. Used by tests to replace YouTube with local files. */
  leadingArgs?: readonly string[]
  /** Lets yt-dlp keep YouTube's player for the next video. Without it, nothing is kept. */
  keep?: KeptPlayers
  /** The proxy and IPv4 that the user chose. The address stands only in "env", see private-text.ts. */
  connection?: { args: readonly string[]; env: Readonly<Record<string, string>> }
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
