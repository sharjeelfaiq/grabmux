import type { PlaceInBackup } from '@shared/backend/database/handed-over'

/** A saved video with those of its files that can be handed over. */
export interface VideoFiles {
  /** What tells it from all others, also from a later one. */
  id: string
  /** "at" is the place among all files of the video, and stays the same if one of them is deleted. */
  files: { at: number; file: string }[]
}

/** Android hands over a few at a time, and the list takes the place of one file in the first group. */
export const stepsFor = (files: number, most: number): number => Math.ceil((files + 1) / most)

/** Those that are still to come, from the place where the last group ended. */
export function filesFrom(videos: readonly VideoFiles[], { ids, skip }: PlaceInBackup) {
  const byId = new Map(videos.map((video) => [video.id, video.files]))
  return ids.map((id, index) => ({
    id,
    files: (byId.get(id) ?? []).filter(({ at }) => index > 0 || at >= skip),
  }))
}

/**
 * The next files for another app. A video with many files can go on in the next group, and is whole only with its last
 * file.
 */
export function nextGroup(left: readonly VideoFiles[], most: number) {
  const files: string[] = []
  const whole: string[] = []
  for (const [index, { id, files: all }] of left.entries()) {
    const taken = all.slice(0, most - files.length)
    files.push(...taken.map(({ file }) => file))
    const first = all[taken.length]
    if (first) {
      const next = { ids: left.slice(index).map((video) => video.id), skip: first.at }
      return { files, whole, next }
    }
    // One whose files were deleted meanwhile is in no backup.
    if (all.length > 0) whole.push(id)
  }
  return { files, whole, next: { ids: [], skip: 0 } }
}
