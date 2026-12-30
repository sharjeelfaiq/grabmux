import { readdir, readFile, rename, rm, stat, truncate } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { copyLargeFile, endOfData } from '@platform/files'
import { workBase } from '@platform/saving'
import type { RestartReason } from '@shared/api'
import { createWorkFolder } from '@shared/backend/files/folders'
import { isStillOffered, readPlan } from '@shared/backend/video/stream-plan'

const REMOVE = { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }

export const isInside = (workFolder: string, saveFolder: string): boolean =>
  resolve(dirname(workFolder)) === resolve(workBase(saveFolder))

const TAIL_BYTES = 1024
/** After a crash, yt-dlp can hold its file until its connection times out. */
const WAIT_MS = 30_000

type EarlierFiles =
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
 * Answers false if a stream had nothing in it but zeros, or is shorter than its record says.
 */
export async function trimUnfinished(workFolder: string): Promise<boolean> {
  const names = await readdir(workFolder)
  let isUsable = true
  for (const name of names.filter((name) => name.endsWith('.part'))) {
    const file = join(workFolder, name)
    // Streams that arrive in pieces keep their own record of what is there.
    const record = name.replace(/\.part$/, '.ytdl')
    if (names.includes(record)) {
      if (!(await dropUnrecorded(file, join(workFolder, record)))) isUsable = false
      continue
    }
    const { size } = await stat(file)
    const end = await endOfData(file)
    if (size > 0 && end === 0) isUsable = false
    await truncate(file, Math.max(0, end - TAIL_BYTES))
  }
  return isUsable
}

/**
 * If yt-dlp was stopped after it had added a piece and before it wrote that down, it would add this
 * piece once more. See additions/keep-pieces.ts for the record.
 */
async function dropUnrecorded(file: string, record: string): Promise<boolean> {
  const [, recorded] = /"bytes": ?(\d+)/.exec(await readFile(record, 'utf8')) ?? []
  // An earlier version of Grabmux left this one.
  if (recorded === undefined) return true
  const { size } = await stat(file)
  if (size > Number(recorded)) await truncate(file, Number(recorded))
  return size >= Number(recorded)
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
  const sameDrive = join(workBase(saveFolder), basename(earlier))
  const isMoved = await rename(earlier, sameDrive).then(
    () => true,
    () => false,
  )
  if (isMoved) return sameDrive

  const folder = await createWorkFolder(saveFolder)
  try {
    for (const name of await readdir(earlier)) {
      await copyLargeFile(join(earlier, name), join(folder, name), signal)
    }
  } catch (error) {
    await rm(folder, REMOVE).catch(() => undefined)
    throw error
  }
  await rm(earlier, REMOVE).catch(() => undefined)
  return folder
}
