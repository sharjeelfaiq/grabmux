import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { runProgram } from '@platform/run-program'
import type { RunningProgram, RunOptions, RunResult } from './running'

const LOOK_EVERY_MS = 60_000
/** So many looks in a row without any sign. They are counted, because a sleeping PC does nothing either. */
const MOST_QUIET_LOOKS = 10
/** FFmpeg may read or write a large file once more without a word. No drive in use is slower than that. */
const BYTES_PER_LOOK = 2 * 1024 * 1024 * 60

/** The reason why a video was not saved. See classify-failure.ts. */
export const HUNG = 'ERROR: This program stopped working twice'

/** Android ends programs like this when it needs the memory. */
const KILLED = 137

/** FFmpeg repeats all of these also when it is stuck. Only the time in the new file says more. */
const REPEATED =
  /^(frame|fps|stream_\w+|bitrate|total_size|out_time(_ms)?|dup_frames|drop_frames|speed|progress)=/

interface WatchedOptions extends RunOptions {
  /** Where its files grow. */
  folder: string
  /** Called before it is tried once more. */
  beforeAgain?: () => Promise<unknown>
}

/**
 * Runs a program that may take hours. If it does nothing for ten minutes, or if the system ends it, it is
 * tried once more. After the second time it counts as failed, with HUNG as its last line.
 */
export function runWatched(options: WatchedOptions): RunningProgram {
  let isStopped = false
  let program: RunningProgram
  let isHung = false

  const start = () => {
    let quietLooks = 0
    let lastTime = ''
    let lastSize = -1
    let isLooking = false
    const running = runProgram({
      ...options,
      onLine: (line, source) => {
        const isTime = line.startsWith('out_time_us=')
        if (isTime ? line !== lastTime : !REPEATED.test(line)) quietLooks = 0
        if (isTime) lastTime = line
        options.onLine?.(line, source)
      },
    })
    const look = async () => {
      if (isLooking) return
      isLooking = true
      const size = await sizeOf(options.folder).finally(() => (isLooking = false))
      quietLooks = size === lastSize ? quietLooks + 1 : 0
      lastSize = size
      if (quietLooks < MOST_QUIET_LOOKS + size / BYTES_PER_LOOK) return
      isHung = true
      clearInterval(timer)
      options.log?.write('This program did nothing for a long time, so Grabmux ends it')
      await running.stop()
    }
    const timer = setInterval(() => void look(), LOOK_EVERY_MS)
    // It fails for whoever waits for it below.
    void running.finished.catch(() => undefined).finally(() => clearInterval(timer))
    return running
  }

  const isLost = ({ code, reason }: RunResult) =>
    !isStopped && (isHung || (code === KILLED && reason === 'exited'))

  const run = async (): Promise<RunResult> => {
    const first = await program.finished
    if (!isLost(first)) return first
    isHung = false
    await options.beforeAgain?.()
    if (isStopped) return first
    program = start()
    const second = await program.finished
    if (!isLost(second)) return second
    options.onLine?.(HUNG, 'stderr')
    return { code: 1, reason: 'exited' }
  }

  program = start()
  return {
    finished: run(),
    stop: () => {
      isStopped = true
      return program.stop()
    },
  }
}

/** Of all files in a folder. One that is just being renamed counts as nothing. */
async function sizeOf(folder: string): Promise<number> {
  const names = await readdir(folder).catch(() => [])
  const sizes = await Promise.all(
    names.map((name) =>
      stat(join(folder, name)).then(
        ({ size }) => size,
        () => 0,
      ),
    ),
  )
  return sizes.reduce((sum, size) => sum + size, 0)
}
