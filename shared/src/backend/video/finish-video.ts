import { rm } from 'node:fs/promises'
import { extname } from 'node:path'
import { moveWithoutOverwriting, setFileDate, workBase } from '@platform/saving'
import type { SubtitleResult, SubtitleTrack } from '@shared/subtitles'
import { errorText } from '../error-text'
import { checkFile, isDamagedInside, type Expected, type FileProblem } from './check-file'
import type { DownloadRequest } from './download-video'
import { dateOf, placeOf } from './list-folder'
import {
  embedSubtitles,
  fetchSubtitles,
  longestSuffix,
  saveBeside,
  subtitleResult,
} from './subtitles'

/** A video that is complete in the job's folder. Each step here gets it. */
export interface MergedVideo {
  request: DownloadRequest
  workFolder: string
  merged: string
  /** The separate streams, if they are still there. */
  parts: string[]
  isStopped: () => boolean
  /** Hears how to stop the program that a step has started. */
  onStart: (stop: () => Promise<void>) => void
}

interface AddedSubtitles {
  /** The video with the subtitles in it, or as it was. */
  file: string
  found: Awaited<ReturnType<typeof fetchSubtitles>>['files']
  refused?: SubtitleTrack[]
  silent?: SubtitleTrack[]
}

export const expectedOf = ({ settings, video }: DownloadRequest): Expected => ({
  ...settings.expects,
  durationSeconds: video.durationSeconds,
})

export const deleteParts = (parts: string[]) =>
  Promise.all(parts.map((part) => rm(part, { force: true })))

export async function checkMerged(
  { request, merged, parts, isStopped, onStart }: MergedVideo,
  usedEarlierFiles: boolean,
): Promise<FileProblem | undefined> {
  const { ffmpeg, ffprobe } = request.programs
  const problem = await checkFile(ffprobe.path, merged, expectedOf(request), request.log, onStart)
  // Files from before an interruption can have damaged places that a merge hides.
  if (!usedEarlierFiles || problem || isStopped()) return problem
  const files = parts.length > 0 ? parts : [merged]
  const isDamaged = await isDamagedInside(ffmpeg.path, files, request.log, onStart)
  return isDamaged ? { kind: 'damaged' } : undefined
}

/** From here on nothing that goes wrong may cost the user the video. */
export async function addSubtitles({
  request,
  workFolder,
  merged,
  parts,
  isStopped,
  onStart,
}: MergedVideo): Promise<AddedSubtitles> {
  const { subtitles: wanted } = request
  let added: AddedSubtitles = { file: merged, found: [] }
  if (!wanted) return added
  request.onSubtitles?.()
  const options = { ...request, workFolder, onStart }
  try {
    const { files: found, refused, silent } = await fetchSubtitles(options, wanted)
    added = { file: merged, found, refused, silent }
    if (wanted.embed && found.length > 0 && !isStopped()) {
      // Embedding needs room for a copy, and the separate streams have done their work.
      await deleteParts(parts)
      const file = await embedSubtitles(options, merged, found, expectedOf(request))
      if (file) added = { ...added, file }
    }
  } catch (error) {
    request.log?.write(`Subtitles: ${errorText(error)}`)
  }
  return added
}

/** Moves everything into the save folder under a good name, and deletes the job's folder. */
export async function saveVideo(
  { request, workFolder, merged, parts }: MergedVideo,
  { file: finished, found, refused, silent }: AddedSubtitles,
): Promise<{ file: string; subtitles?: SubtitleResult }> {
  const { saveFolder, subtitles: wanted } = request
  // Copying needs room, and the separate streams have done their work.
  if (workBase(saveFolder) !== saveFolder) await deleteParts(parts)
  const extraRoom = longestSuffix(wanted?.tracks ?? [])
  const { folder, name } = await placeOf(request, extraRoom)
  const file = await moveWithoutOverwriting(finished, folder, name, extname(finished))
  const date = dateOf(request)
  if (date) {
    await setFileDate(file, date).catch((error: unknown) => {
      request.log?.write(`Date of the file: ${errorText(error)}`)
    })
  }
  const isEmbedded = finished !== merged
  const saved = isEmbedded ? found.map(({ track }) => track) : await saveBeside(file, folder, found)
  // The video is safe now, so a leftover folder is not worth an error.
  await rm(workFolder, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined)
  const reasons = { refused, silent }
  return { file, ...(wanted && { subtitles: subtitleResult(wanted, saved, isEmbedded, reasons) }) }
}
