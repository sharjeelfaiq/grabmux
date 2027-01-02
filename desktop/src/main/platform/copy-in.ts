import { randomUUID } from 'node:crypto'
import { constants, readdirSync } from 'node:fs'
import { link, open, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { folderExists } from '@shared/backend/files/folders'
import { workOnThisPc } from './drive'

// Brings a file from another drive to its place. Whoever watches the folder, like Google Drive, sees the
// name only when the file is complete, and can never read half of it.

/** A file that is not complete yet. */
export const partName = (id = randomUUID().slice(0, 8)): string => `.grabmux-${id}.part`
export const PART = /^\.grabmux-[0-9a-f]{8}\.part$/
const NOTE = /^copy-[0-9a-f]{8}\.txt$/

/** Nobody else can open the file meanwhile. Node hands this number on to Windows. */
const ALONE = 0x10000000
const NEW_FILE = constants.O_CREAT | constants.O_EXCL | constants.O_RDWR | ALONE
const CHUNK_BYTES = 4 * 1024 * 1024

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException).code ?? ''

/** A virus scanner or Drive can have a new file open for a moment. */
export async function patiently(action: () => Promise<void>): Promise<void> {
  for (let left = 10; ; left--) {
    try {
      return await action()
    } catch (error) {
      if (left === 0 || !/^(EBUSY|EPERM|EACCES)$/.test(codeOf(error))) throw error
    }
    await wait(100)
  }
}

/** Kites.mp4, Kites (2).mp4 and so on. */
function* namesFor(folder: string, name: string, ending: string): Generator<string, never> {
  for (let copy = 1; copy < 1000; copy++) {
    yield join(folder, `${name}${copy === 1 ? '' : ` (${copy})`}${ending}`)
  }
  throw new Error(`Too many files are already named ${name}`)
}

/** Moves a file on its drive to the first free name. It claims the name with an empty file. */
export async function claimName(
  file: string,
  folder: string,
  name: string,
  ending: string,
): Promise<string> {
  const names = namesFor(folder, name, ending)
  for (;;) {
    const target = names.next().value
    try {
      // Creating the file first claims the name, even if two downloads finish together.
      await (await open(target, 'wx')).close()
    } catch (error) {
      if (codeOf(error) === 'EEXIST') continue
      throw error
    }
    try {
      await rename(file, target)
      return target
    } catch (error) {
      await rm(target, { force: true })
      throw error
    }
  }
}

/** The same without an empty file. The complete one gets a second name, and then loses the first one. */
export async function place(
  file: string,
  folder: string,
  name: string,
  ending: string,
): Promise<string> {
  // Windows refuses this while another program keeps the file, which would then stay under both names.
  await patiently(() => rename(file, file)).catch((error: unknown) => {
    // A drive that does not know this at all may still do the rest.
    if (codeOf(error) === 'EBUSY') throw error
  })
  const names = namesFor(folder, name, ending)
  for (;;) {
    const target = names.next().value
    try {
      await link(file, target)
    } catch (error) {
      if (codeOf(error) === 'EEXIST') continue
      if (codeOf(error) === 'EXDEV') throw error
      // Sticks, some network drives and the letter of Drive may know no second name for a file.
      return claimName(file, folder, name, ending)
    }
    try {
      // If somebody else has taken the first name away meanwhile, the second one is all there is.
      await patiently(() => rm(file, { force: true }))
    } catch (error) {
      await rm(target, { force: true }).catch(() => undefined)
      throw error
    }
    return target
  }
}

async function copyTo(
  from: string,
  part: string,
  signal: AbortSignal | undefined,
  moved: ((bytes: number) => void) | undefined,
): Promise<void> {
  const source = await open(from, 'r')
  try {
    const target = await open(part, NEW_FILE)
    try {
      const chunk = Buffer.alloc(CHUNK_BYTES)
      let copied = 0
      for (;;) {
        signal?.throwIfAborted()
        const { bytesRead } = await source.read(chunk, 0, CHUNK_BYTES, copied)
        if (bytesRead === 0) break
        // One write can take less than all of it.
        await target.writeFile(chunk.subarray(0, bytesRead))
        copied += bytesRead
        moved?.(bytesRead)
      }
      const { size, atime, mtime } = await source.stat()
      if (copied !== size) throw new Error('The file was changed while it was copied')
      // Otherwise it could have its name before its content is on the drive.
      await target.sync()
      if ((await target.stat()).size !== size) throw new Error('Not all of the file was written')
      // Last, because for the backup of another PC an old unfinished file is one that was left behind.
      await target.utimes(atime, mtime)
    } finally {
      await target.close()
    }
  } finally {
    await source.close()
  }
}

/** The notes of copies that are going on now. */
const running = new Set<string>()

/** While the drive of the file is not there, the note stays for a later start. */
async function forget(part: string, note: string): Promise<void> {
  await rm(part, { force: true })
  if (await folderExists(dirname(part))) await rm(note, { force: true })
}

/**
 * Copies a file into a folder on another drive, under the first free name. After an error nothing of it stays
 * there. Where the unfinished file is, is written down before. If the power fails, the next start deletes it.
 */
export async function copyIn(
  source: string,
  folder: string,
  name: string,
  ending: string,
  signal?: AbortSignal,
  /** Hears the size of each piece. */
  moved?: (bytes: number) => void,
): Promise<string> {
  const id = randomUUID().slice(0, 8)
  const part = join(folder, partName(id))
  const note = join(workOnThisPc(), `copy-${id}.txt`)
  running.add(note)
  try {
    await writeFile(note, part, { flush: true })
    await copyTo(source, part, signal, moved)
    return await place(part, folder, name, ending)
  } finally {
    await forget(part, note).catch(() => undefined)
    running.delete(note)
  }
}

/** Deletes what is left of a copy when Grabmux or the PC was ended in the middle of it. */
export async function removeLeftCopies(): Promise<void> {
  const work = workOnThisPc()
  const notes = readdirSync(work).filter((name) => NOTE.test(name))
  for (const name of notes) {
    const note = join(work, name)
    if (running.has(note)) continue
    const part = await readFile(note, 'utf8').catch(() => '')
    // Nothing else is ever deleted, whatever the note says.
    const isPart = isAbsolute(part) && PART.test(basename(part))
    await (isPart ? forget(part, note) : rm(note, { force: true })).catch(() => undefined)
  }
}
