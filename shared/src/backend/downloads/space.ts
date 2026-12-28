import { formatBytes } from '@shared/common/format-bytes'
import { FAT_LIMIT, type FolderCheck } from '@shared/backend/files/folders'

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

/** Finds out before the download whether the drive or card takes a file of this size. */
export async function checkFileSize(
  bytes: number | null,
  takesLargeFiles: () => Promise<boolean>,
): Promise<FolderCheck> {
  if (bytes === null || bytes <= FAT_LIMIT) return { ok: true }
  if (await takesLargeFiles().catch(() => true)) return { ok: true }
  return {
    ok: false,
    problem: 'file-too-large',
    message: `The file would have about ${formatBytes(bytes)}, but the drive or card with your save folder takes no file over 4 GB. Choose another folder or a lower quality.`,
  }
}
