import { stat } from 'node:fs/promises'
import type { RestartReason, SavedNote } from '@shared/api'
import { isOverLimit } from '@shared/choose-version'
import type { FailureKind } from '@shared/failures'
import type { Naming } from '@shared/naming'
import type { Part } from '@shared/part'
import type { SubtitleResult } from '@shared/subtitles'
import { errorText } from '../error-text'
import type { FileProblem } from './check-file'
import { classifyFailure } from './classify-failure'
import type { Chapter } from './chapters'
import { convertToMp3 } from './convert-sound'
import { cutExactly, cutWhole, requestOfPart } from './cut-part'
import type { Cut } from './cut-subtitles'
import { addCover, canHaveCover, type Cover } from './cover'
import { writeDetails, type FileDetails } from './file-details'
import { fetchStreams, createWorkFolder, findWorkFiles, type FetchOptions } from './fetch-streams'
import { addSubtitles, checkMerged, deleteParts, saveVideo, type MergedVideo } from './finish-video'
import { mergeStreams } from './merge-streams'
import type { ListPlace } from './list-folder'
import type { WantedSubtitles } from './subtitles'
import { folderExists, isTooFull } from './folders'
import { checkEarlierFiles, emptyWorkFolder, isInside, moveWorkFolder } from './work-folder'

export interface DownloadRequest extends Omit<FetchOptions, 'workFolder'> {
  video: {
    id: string
    title: string
    durationSeconds: number | null
    channel?: string | null
    publishedOn?: string | null
  }
  saveFolder: string
  /** As usual if it is missing. */
  naming?: Naming
  /** For a video of a list. */
  place?: ListPlace
  /** Only this part of the video is saved. */
  part?: Part
  /** Only the part is downloaded. Without it, the whole video is, and then cut. */
  fetchesPart?: boolean
  /** Which piece of the video the file has, as soon as that is known. */
  cut?: Cut
  /** The folder of an earlier attempt, to go on from where that one stopped. */
  workFolder?: string
  /** Only joins the streams that are already in that folder. */
  mergeOnly?: boolean
  /** Called with the folder for the partial files, as soon as it is known. */
  onWorkFolder?: (workFolder: string) => void
  /** Called when the earlier files cannot be used and the download starts again. */
  onRestart?: (reason: RestartReason) => void
  /** Called when the merged file is about to be checked. */
  onChecking?: () => void
  /** Called while the sound is converted, with how much of it is done, from 0 to 1. */
  onConverting?: (done: number) => void
  /** The same while a part is cut out of the video. */
  onCutting?: (done: number) => void
  /** Written into the file. Nothing is written without them. */
  fileDetails?: FileDetails
  chapters?: Chapter[]
  /** The picture that players show. The file stays without one if this is missing. */
  cover?: Cover
  subtitles?: WantedSubtitles
  /** Called when the video is good and its subtitles come next. */
  onSubtitles?: () => void
}

export type DownloadResult =
  | {
      status: 'saved'
      file: string
      subtitles?: SubtitleResult
      /** What did not work, although the file is good. */
      notes: SavedNote[]
    }
  | { status: 'stopped'; workFolder: string }
  | { status: 'failed'; step: 'download' | 'merge'; output: string; workFolder: string }
  | { status: 'failed'; step: 'check'; problem: FileProblem; workFolder: string }

type FailedDownload = Extract<DownloadResult, { status: 'failed' }>

export async function failureKind(result: FailedDownload): Promise<FailureKind> {
  if (result.step === 'check') return 'check'
  const kind = classifyFailure(result.output)
  if (result.step === 'download' || kind === 'disk-full' || kind === 'engine') return kind
  if (!(await folderExists(result.workFolder))) return 'folder'
  // FFmpeg does not always say that the drive is full.
  return (await isTooFull(result.workFolder).catch(() => false)) ? 'disk-full' : 'merge'
}

const isDamage = async (result: FailedDownload): Promise<boolean> =>
  ['merge', 'check'].includes(await failureKind(result))

export interface DownloadRun {
  result: Promise<DownloadResult>
  stop: () => Promise<void>
}

/** Downloads one video and saves it as one file in the chosen folder. */
export function downloadVideo(request: DownloadRequest): DownloadRun {
  const stopping = new AbortController()
  let stopped = false
  let stopCurrent: (() => Promise<void>) | undefined

  const run = async (): Promise<DownloadResult> => {
    const { saveFolder, workFolder: earlier } = request
    let workFolder: string
    if (!earlier) workFolder = await createWorkFolder(saveFolder)
    else if (isInside(earlier, saveFolder)) workFolder = earlier
    else {
      try {
        workFolder = await moveWorkFolder(earlier, saveFolder, stopping.signal)
      } catch (error) {
        if (stopped) return { status: 'stopped', workFolder: earlier }
        throw error
      }
    }
    try {
      request.onWorkFolder?.(workFolder)
      if (!earlier || request.mergeOnly) return await downloadInto(workFolder)
      if (request.fetchesPart) {
        // FFmpeg cannot go on with half a part.
        await emptyWorkFolder(workFolder)
        return await downloadInto(workFolder)
      }

      const files = await checkEarlierFiles(workFolder, request.infoJson, stopping.signal)
      if (stopped) return { status: 'stopped', workFolder }
      if (files.state === 'usable') {
        const result = await downloadInto(workFolder, files.streams)
        if (result.status !== 'failed' || !(await isDamage(result))) return result
        await startOver(workFolder, 'damaged')
      } else if (files.state !== 'none') await startOver(workFolder, files.state)
      return await downloadInto(workFolder)
    } catch (error) {
      // The folder can disappear or be locked at any moment.
      const output = errorText(error)
      request.log?.write(output)
      return { status: 'failed', step: 'download', output, workFolder }
    }
  }

  const startOver = async (workFolder: string, reason: RestartReason): Promise<void> => {
    request.log?.write(`Starting again, because the earlier files are ${reason}`)
    await emptyWorkFolder(workFolder)
    request.onRestart?.(reason)
  }

  /** The streams are named when a download goes on with files it already has. */
  const downloadInto = async (workFolder: string, streams?: string): Promise<DownloadResult> => {
    if (stopped) return { status: 'stopped', workFolder }

    const make = request.mergeOnly ? mergeStreams : fetchStreams
    const { part, fetchesPart } = request
    const fetched = fetchesPart ? part : undefined
    const fetching = await make({ ...request, workFolder, streams, part: fetched })
    stopCurrent = fetching.stop
    if (stopped) await fetching.stop()
    const { code, reason, output, startsAt = 0 } = await fetching.result
    if (reason !== 'exited') return { status: 'stopped', workFolder }

    const { merged, streams: parts } = await findWorkFiles(workFolder, request.settings)
    if (code !== 0 || !merged) {
      const isMerge = request.mergeOnly || /Postprocessing:/.test(output)
      const step = isMerge ? 'merge' : 'download'
      return { status: 'failed', step, output, workFolder }
    }

    let video: MergedVideo = {
      request: fetched ? requestOfPart(request, fetched, startsAt) : request,
      workFolder,
      merged,
      parts,
      isStopped: () => stopped,
      onStart: (stop) => (stopCurrent = stop),
    }
    request.onChecking?.()
    const problem = await checkMerged(video, streams !== undefined)
    if (stopped) return { status: 'stopped', workFolder }
    // FFmpeg also ends a part as if nothing had happened when the connection was lost for good.
    if (problem && fetched && classifyFailure(output) === 'network') {
      return { status: 'failed', step: 'download', output, workFolder }
    }
    if (problem) return { status: 'failed', step: 'check', problem, workFolder }
    if (part && !fetched) {
      request.onCutting?.(0)
      const cut = await cutWhole(video, part)
      if (stopped) return { status: 'stopped', workFolder }
      if (!cut) return { status: 'failed', step: 'merge', output, workFolder }
      video = cut
    }

    const { finished, notes } = await improve(video)
    if (stopped) return { status: 'stopped', workFolder }

    const withSubtitles = await addSubtitles(finished)
    if (stopped) return { status: 'stopped', workFolder }
    // Last, because in an MKV each further copy would make a second video of the cover.
    const { cover } = request
    if (cover && canHaveCover(withSubtitles.file)) {
      const isEmbedded = withSubtitles.file !== finished.merged
      // Subtitles may end after the picture, so the length is not compared again.
      const { request } = finished
      const details = isEmbedded ? { ...request.video, durationSeconds: null } : request.video
      const last = {
        ...finished,
        merged: withSubtitles.file,
        request: { ...request, video: details },
      }
      if (!(await addCover(last, cover, stopping.signal))) notes.push('no-cover')
      if (stopped) return { status: 'stopped', workFolder }
    }
    const { maxMb } = request.settings
    // Sites are not always right about their sizes.
    if (maxMb && isOverLimit((await stat(withSubtitles.file)).size, maxMb)) notes.push('over-limit')
    return { status: 'saved', ...(await saveVideo(finished, withSubtitles)), notes }
  }

  /** Changes the good file as the user wants. A step that fails leaves it as it was. */
  const improve = async (video: MergedVideo) => {
    const { settings, fileDetails, part, cover } = request
    const { mp3Kbps, sounds, lacksSound, lacksPicture } = settings
    const notes: SavedNote[] = []
    if (lacksPicture) notes.push('other-picture')
    if (lacksSound) notes.push('other-language')
    let finished = video
    if (part?.isExact && settings.expects.video) {
      const exact = await cutExactly(video, part, request)
      if (exact) finished = exact
      else notes.push('not-exact')
    }
    const { chapters = [] } = finished.request
    const hasChapters = chapters.length > 0
    const hasFacts = fileDetails !== undefined || hasChapters || sounds !== undefined
    if (mp3Kbps) {
      const mp3 = await convertToMp3(video, mp3Kbps)
      if (mp3) finished = { ...video, merged: mp3, parts: [...video.parts, video.merged] }
      else notes.push('original-sound')
    }
    // Each copy needs room, and the separate streams have done their work.
    if ((hasFacts || cover) && !stopped) {
      await deleteParts(finished.parts.filter((file) => file !== video.merged))
    }
    if (hasFacts && !stopped) {
      if (!(await writeDetails(finished, fileDetails, chapters, sounds))) {
        if (fileDetails) notes.push('no-details')
        if (hasChapters) notes.push('no-chapters')
      }
    }
    return { finished, notes }
  }

  return {
    result: run(),
    stop: async () => {
      stopped = true
      stopping.abort()
      await stopCurrent?.()
    },
  }
}
