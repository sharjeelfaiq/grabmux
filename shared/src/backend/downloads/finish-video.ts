import { rm } from 'node:fs/promises'
import { basename, extname } from 'node:path'
import {
  moveWithoutOverwriting,
  savedName,
  saveFolderExists,
  setFileDate,
  workBase,
} from '@platform/saving'
import type { SubtitleResult, SubtitleTrack } from '@shared/facts/text/subtitles'
import type { FileCuts } from '@shared/facts/parts/place-in-file'
import { errorText } from '@shared/backend/common/error-text'
import {
  checkFile,
  expectedOf,
  isDamagedInside,
  type FileProblem,
} from '@shared/backend/engines/check-file'
import type { DownloadRequest } from './download-video'
import { moveExtras, type MadeExtra } from '@shared/backend/files/extra-files'
import { dateOf, placeOf } from '@shared/backend/files/list-folder'
import type { SavedPiece } from '@shared/backend/parts/split-video'
import {
  cutFetched,
  embedSubtitles,
  fetchSubtitles,
  longestSuffix,
  saveBeside,
  subtitleResult,
  type FetchedSubtitles,
  type SubtitleFile,
} from '@shared/backend/text/subtitles'

/** A video that is complete in the job's folder. Each step here gets it. */
export interface MergedVideo {
  request: DownloadRequest
  workFolder: string
  merged: string
  /** The separate streams, if they are still there. */
  parts: string[]
  /** What is saved beside it. */
  extras?: MadeExtra[]
  isStopped: () => boolean
  /**
   * Hears how to stop the program that a step has started. One that starts after the user has
   * stopped the job ends at once.
   */
  onStart: (stop: () => Promise<void>) => void
}

/** What is in the save folder now. */
export interface SavedFiles {
  file: string
  /** All of them, if the video was split. */
  files?: SavedPiece[]
  /** Which pieces of the video each of them has. */
  cuts?: FileCuts
  subtitles?: SubtitleResult
}

/** Which pieces of the video such a file has. */
export const cutsOf = ({ request: { cuts } }: Pick<MergedVideo, 'request'>): FileCuts[number] =>
  cuts?.map(({ from, to }) => ({ from, to: Number.isFinite(to) ? to : null })) ?? null

export interface AddedSubtitles {
  /** The video with the subtitles in it, or as it was. */
  file: string
  found: Awaited<ReturnType<typeof fetchSubtitles>>['files']
  refused?: SubtitleTrack[]
  silent?: SubtitleTrack[]
}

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
export async function addSubtitles(
  { request, workFolder, merged, parts, isStopped, onStart }: MergedVideo,
  /** Those of the whole video, if they are there already. */
  all?: FetchedSubtitles,
): Promise<AddedSubtitles> {
  const { subtitles: wanted } = request
  let added: AddedSubtitles = { file: merged, found: [] }
  if (!wanted) return added
  request.onSubtitles?.()
  const options = { ...request, workFolder, onStart }
  try {
    const {
      files: found,
      refused,
      silent,
    } = all ? await cutFetched(all, options, wanted) : await fetchSubtitles(options, wanted)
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

/** Moves a finished file and its subtitles to this place. */
export async function moveVideo(
  { request, merged }: MergedVideo,
  { file: finished, found }: AddedSubtitles,
  { folder, name }: { folder: string; name: string },
  onPlaced?: (file: string) => void,
): Promise<{ file: string; tracks: SubtitleTrack[]; beside: SubtitleFile[] }> {
  const file = await moveWithoutOverwriting(finished, folder, name, extname(finished))
  onPlaced?.(file)
  const date = dateOf(request)
  if (date) {
    await setFileDate(file, date).catch((error: unknown) => {
      request.log?.write(`Date of the file: ${errorText(error)}`)
    })
  }
  const beside = finished === merged ? await saveBeside(file, folder, found) : []
  const saved = finished === merged ? beside : found
  return { file, tracks: saved.map(({ track }) => track), beside }
}

/** Copying needs room, and the separate streams have done their work. */
export async function makeRoom({ request, parts }: MergedVideo): Promise<void> {
  const { saveFolder } = request
  if (workBase(saveFolder) === saveFolder) return
  // The download goes on with them when the folder is there again.
  if (!(await saveFolderExists(saveFolder))) throw new Error('ENOENT: the save folder is gone')
  // Of a recording, one file always stays from which it can be saved again. No site has it any more.
  const isNeeded = (file: string) => request.live !== undefined && !/^video\.f/.test(basename(file))
  await deleteParts(parts.filter((file) => !isNeeded(file)))
}

/** Moves everything into the save folder under a good name, and deletes the job's folder. */
export async function saveVideo(video: MergedVideo, added: AddedSubtitles): Promise<SavedFiles> {
  const { request, workFolder, merged } = video
  const { subtitles: wanted } = request
  await makeRoom(video)
  const place = await placeOf(request, longestSuffix(wanted?.tracks ?? []))
  const { file, tracks } = await moveVideo(video, added, place, request.onPlaced)
  const others = await moveExtras(video, { folder: place.folder, name: savedName(file) })
  const title = request.settings.expects.video ? 'Video' : 'Sound'
  await deleteWorkFolder(workFolder)
  const subtitles =
    wanted && subtitleResult(wanted, tracks, added.file !== merged ? 'inside' : 'beside', added)
  return {
    file,
    cuts: [cutsOf(video)],
    ...(others.length > 0 && { files: [{ title, file }, ...others] }),
    ...(subtitles && { subtitles }),
  }
}

/** The video is safe by then, so a leftover folder is not worth an error. */
export const deleteWorkFolder = (workFolder: string): Promise<void> =>
  rm(workFolder, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined)
