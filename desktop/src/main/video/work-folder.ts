import { createReadStream, createWriteStream } from 'node:fs'
import { open, readdir, rename, rm, stat, truncate } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { RestartReason } from '@shared/api'
import { createWorkFolder } from './fetch-streams'
import { isStillOffered, readPlan } from './stream-plan'

const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

export const isInside = (workFolder: string, saveFolder: string): boolean =>
  resolve(dirname(workFolder)) === resolve(saveFolder)

const TAIL_BYTES = 1024
const CHUNK_BYTES = 1024 * 1024
/** After a crash, yt-dlp can hold its file until its connection times out. */
const WAIT_MS = 30_000

export type EarlierFiles =
  { state: 'none' } | { state: 'usable'; streams: string } | { state: RestartReason }

/** Finds out whether an earlier attempt can go on, and gets its files ready for it. */
export async function checkEarlierFiles(
  workFolder: string,
  infoJson: string,
  signal: AbortSignal,
): Promise<EarlierFiles> {
  const names = (await readdir(workFolder)).filter((name) => /^video\./.test(name))
  if (names.length === 0) return { state: 'none' }
  for (const name of names) await waitUntilFree(join(workFolder, name), signal)

  const plan = await readPlan(workFolder)
  if (!plan) return { state: 'damaged' }
  if (!isStillOffered(plan, infoJson)) return { state: 'changed' }
  for (const { id, bytes } of plan) {
    for (const name of names.filter((name) => name.startsWith(`video.f${id}.`))) {
      const file = join(workFolder, name)
      const { size } = await stat(file)
      if (bytes !== null && size > bytes) return { state: 'damaged' }
      const isComplete = /^video\.f[^.]+\.[^.]+$/.test(name)
      const isShort =
        (bytes !== null && size < bytes) || (await endOfData(file)) < size - TAIL_BYTES
      // It got its final name, but not all of it reached the drive.
      if (isComplete && isShort) await rename(file, `${file}.part`)
    }
  }
  if (!(await trimUnfinished(workFolder))) return { state: 'damaged' }
  return { state: 'usable', streams: plan.map(({ id }) => id).join('+') }
}

/** Windows refuses to rename a file, even to its own name, while a program writes to it. */
async function waitUntilFree(file: string, signal: AbortSignal): Promise<void> {
  const end = Date.now() + WAIT_MS
  for (;;) {
    try {
      return await rename(file, file)
    } catch (error) {
      if (signal.aborted) return
      if (Date.now() > end) throw error
      await new Promise((done) => setTimeout(done, 200))
    }
  }
}

/**
 * Drops the end of unfinished streams before yt-dlp goes on with them. The end may
 * be damaged, and yt-dlp fails if a stream turns out to be complete already.
 * Answers false if a stream had nothing in it but zeros.
 */
export async function trimUnfinished(workFolder: string): Promise<boolean> {
  const names = await readdir(workFolder)
  let isUsable = true
  for (const name of names.filter((name) => name.endsWith('.part'))) {
    // Streams that arrive in pieces keep their own record of what is there.
    if (names.includes(name.replace(/\.part$/, '.ytdl'))) continue
    const file = join(workFolder, name)
    const { size } = await stat(file)
    const end = await endOfData(file)
    if (size > 0 && end === 0) isUsable = false
    await truncate(file, Math.max(0, end - TAIL_BYTES))
  }
  return isUsable
}

/** When the power fails, Windows can leave zeros where the last data should be. */
async function endOfData(path: string): Promise<number> {
  const file = await open(path)
  try {
    const chunk = Buffer.alloc(CHUNK_BYTES)
    let end = (await file.stat()).size
    while (end > 0) {
      const start = Math.max(0, end - CHUNK_BYTES)
      const { bytesRead } = await file.read(chunk, 0, end - start, start)
      const last = chunk.subarray(0, bytesRead).findLastIndex((byte) => byte !== 0)
      if (last >= 0) return start + last + 1
      end = start
    }
    return 0
  } finally {
    await file.close()
  }
}

export async function emptyWorkFolder(workFolder: string): Promise<void> {
  for (const name of await readdir(workFolder)) await rm(join(workFolder, name), REMOVE)
}

/**
 * Brings the unfinished files of an earlier attempt to another save folder. The
 * old folder is removed only after everything has arrived in the new one.
 */
export async function moveWorkFolder(
  earlier: string,
  saveFolder: string,
  signal: AbortSignal,
): Promise<string> {
  const sameDrive = join(saveFolder, basename(earlier))
  const isMoved = await rename(earlier, sameDrive).then(
    () => true,
    () => false,
  )
  if (isMoved) return sameDrive

  const folder = await createWorkFolder(saveFolder)
  try {
    for (const name of await readdir(earlier)) {
      const from = createReadStream(join(earlier, name))
      await pipeline(from, createWriteStream(join(folder, name)), { signal })
    }
  } catch (error) {
    await rm(folder, REMOVE).catch(() => undefined)
    throw error
  }
  await rm(earlier, REMOVE).catch(() => undefined)
  return folder
}
