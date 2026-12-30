import { stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { EngineStatus } from '@shared/api'
import { classifyFailure } from './classify-failure'
import type { KeptPlayers } from '@shared/backend/engines/additions/keep-player'

/** Programs that can be replaced without a new version of Grabmux. */
export type UpdatableEngine = EngineStatus['engines'][number]['name']

export interface Program {
  path: string
  /** What the program at that path runs, if it is not the engine itself. */
  file?: string
  version: string
  /** Placed before every other option. Used by tests to replace YouTube with local files. */
  leadingArgs?: readonly string[]
  /** Lets yt-dlp keep YouTube's player for the next video. Without it, nothing is kept. */
  keep?: KeptPlayers
  /** Stands at yt-dlp: how often a damaged program was repaired since the start of Grabmux. */
  repairs?: number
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

/** A download that is not the file that its makers have published. */
export class WrongFileError extends Error {}

/** A program that is not there or was changed, and that Grabmux could not repair. */
export class BrokenProgram extends Error {
  constructor(
    readonly program: string,
    reason = `Grabmux is missing ${program}.`,
  ) {
    super(`${reason} Reinstall Grabmux.`)
  }
}

/** Like "deno" for deno.exe, and "ffmpeg" for libgrabmux_ffmpeg.so. */
const nameOf = (file: string) => basename(file).replace(/^libgrabmux_|\.(exe|so)$/g, '')

/** Changes when somebody deletes or damages one of the programs. */
async function stateOf({ ytDlp, js, ffmpeg, ffprobe }: Programs): Promise<string> {
  const looks = [ytDlp, js, ffmpeg, ffprobe].map(async ({ file, path }) => {
    const found = await stat(file ?? path).catch(() => undefined)
    if (!found) throw new BrokenProgram(nameOf(file ?? path))
    return `${found.size} ${found.mtimeMs}`
  })
  return (await Promise.all(looks)).join()
}

/**
 * Prepares the programs once, again after one of them was replaced, and again when one was deleted or
 * damaged in the meantime.
 */
export function keepPrograms(prepare: () => Promise<Programs>) {
  let ready: Promise<{ programs: Programs; state: string }> | undefined
  let repairs = 0
  const getReady = () => {
    const started = prepare().then(async (programs) => ({
      programs: { ...programs, ytDlp: { ...programs.ytDlp, repairs } },
      state: await stateOf(programs),
    }))
    ready = started
    // A failed start is tried again on the next request.
    started.catch(() => {
      if (ready === started) ready = undefined
    })
    return started
  }
  return {
    load: async (): Promise<Programs> => {
      const known = ready ?? getReady()
      const { programs, state } = await known
      if ((await stateOf(programs).catch(() => '')) === state) return programs
      // Somebody else may have asked at the same time.
      if (ready === known) {
        repairs++
        return (await getReady()).programs
      }
      return (await (ready ?? getReady())).programs
    },
    /** The next request looks up the programs again and finds the new one. */
    lookAgainAfter: async (change: Promise<void>): Promise<void> => {
      await change
      ready = undefined
    },
  }
}

/**
 * The programs, if one of them had to be repaired since they were loaded. Then what failed with them
 * is worth another try, unless the site itself refused it.
 */
export async function repairedSince(
  before: Programs,
  output: string,
  load: () => Promise<Programs>,
): Promise<Programs | undefined> {
  if (/^(bot-check|rate-limit)$/.test(classifyFailure(output))) return undefined
  const now = await load().catch(() => undefined)
  return now?.ytDlp.repairs === before.ytDlp.repairs ? undefined : now
}
