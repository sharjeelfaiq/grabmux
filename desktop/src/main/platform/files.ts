import { createReadStream, createWriteStream } from 'node:fs'
import { open, readFile, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'

const CHUNK_BYTES = 1024 * 1024

/** When the power fails, Windows can leave zeros where the last data should be. */
export async function endOfData(path: string): Promise<number> {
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

/** One packet of a video in pieces is this long. */
const LEAST_OVERLAP = 188

export async function overlapOf(path: string, other: string): Promise<number> {
  const piece = await readFile(other)
  const file = await open(path)
  try {
    const { size } = await file.stat()
    const end = Buffer.alloc(Math.min(size, piece.length))
    await file.read(end, 0, end.length, size - end.length)
    if (end.length < LEAST_OVERLAP) return 0
    const head = piece.subarray(0, LEAST_OVERLAP)
    for (let at = end.indexOf(head); at >= 0; at = end.indexOf(head, at + 1)) {
      const length = end.length - at
      if (end.subarray(at).equals(piece.subarray(0, length))) return length
    }
    return 0
  } finally {
    await file.close()
  }
}

export const readBytes = (path: string): Promise<Uint8Array> => readFile(path)
export const writeBytes = (path: string, bytes: Uint8Array): Promise<void> => writeFile(path, bytes)

export const copyLargeFile = (from: string, to: string, signal: AbortSignal): Promise<void> =>
  pipeline(createReadStream(from), createWriteStream(to), { signal })
