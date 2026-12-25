import { createReadStream, createWriteStream } from 'node:fs'
import { open } from 'node:fs/promises'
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

export const copyLargeFile = (from: string, to: string, signal: AbortSignal): Promise<void> =>
  pipeline(createReadStream(from), createWriteStream(to), { signal })
