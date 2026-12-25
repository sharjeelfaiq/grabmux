import { formatBytes } from '@shared/format-bytes'
import type { FolderCheck } from './folders'

/** Compares what a download needs with what is free. */
export async function checkSpace(
  neededBytes: number | null,
  freeBytes: () => Promise<number>,
  /** Where the video goes, as people call it. */
  place: string,
): Promise<FolderCheck> {
  if (neededBytes === null) {
    return { ok: true, warning: 'The size of this video is unknown, so it may not fit.' }
  }
  const free = await freeBytes().catch(() => null)
  if (free === null) {
    return { ok: true, warning: `Grabmux could not check the free space for ${place}.` }
  }
  if (free < neededBytes) {
    return {
      ok: false,
      problem: 'not-enough-space',
      message: `This download needs about ${formatBytes(neededBytes)} of free space, but only ${formatBytes(free)} is free. Choose another folder or a lower quality.`,
    }
  }
  return { ok: true }
}
