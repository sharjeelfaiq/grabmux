import { stat } from 'node:fs/promises'
import type { RestartReason, SavedNote } from '@shared/api'
import { isOverLimit } from '@shared/facts/video/choose-version'
import type { Naming } from '@shared/facts/files/naming'
import type { Part } from '@shared/facts/parts/part'
import { errorText } from '@shared/backend/common/error-text'
import type { FileProblem } from '@shared/backend/engines/check-file'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import type { Chapter } from '@shared/backend/files/chapters'
import { cutWhole, requestOfPart } from '@shared/backend/parts/cut-part'
import type { Cut } from '@shared/backend/parts/cuts'
import type { WantedExtras } from '@shared/backend/files/extra-files'
import type { Cover } from '@shared/backend/files/cover'
import type { FileDetails } from '@shared/backend/files/file-details'
import { fetchStreams, findWorkFiles, type FetchOptions } from './fetch-streams'
import { createWorkFolder } from '@shared/backend/files/folders'
import { deleteParts, saveVideo, type MergedVideo, type SavedFiles } from './finish-video'
import { addFacts, addRest, convert } from './improve-video'
import { mergeStreams } from './merge-streams'
import { checkDownloaded } from './real-length'
import { recordLive, type RecordOptions } from './record-live'
import type { ListPlace } from '@shared/backend/files/list-folder'
import type { SponsorPlan } from '@shared/backend/parts/sponsor-parts'
import { saveSplit, splitVideo, type SplitPlan } from '@shared/backend/parts/split-video'
import type { WantedSubtitles } from '@shared/backend/text/subtitles'
import { isDamage } from './failure-kind'
import { checkEarlierFiles, emptyWorkFolder, isInside, moveWorkFolder } from './work-folder'

export interface DownloadRequest extends Omit<FetchOptions, 'workFolder'> {
  video: {
    id: string
    title: string
    durationSeconds: number | null
    channel?: string | null
    publishedOn?: string | null
    song?: { title: string; track: number | null }
    /** Nothing else is saved, and the file stays as the site has it. */
    isPhoto?: true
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
  /** Which pieces of the video the file has, as soon as that is known. */
  cuts?: readonly Cut[]
  /** The folder of an earlier attempt, to go on from where that one stopped. */
  workFolder?: string
  /** Only joins the streams that are already in that folder. */
  mergeOnly?: boolean
  /** The video is a stream that is still running, and it is recorded until this or until it ends. */
  live?: Pick<RecordOptions, 'limit' | 'onRecorded' | 'onJoining'>
  /** Called with the folder for the partial files before it is made, and when it is there. */
  onWorkFolder?: (workFolder: string, isThere: boolean) => void
  /** Called at once when the finished file is in the save folder. */
  onPlaced?: (file: string) => void
  /** Called when the earlier files cannot be used and the download starts again. */
  onRestart?: (reason: RestartReason) => void
  /** Called when the merged file is about to be checked. */
  onChecking?: () => void
  /** Hears the real length if the site was wrong. */
  onLength?: (seconds: number) => void
  /** Called while the sound is converted, with how much of it is done, from 0 to 1. */
  onConverting?: (done: number) => void
  /** The same while a part is cut out of the video. */
  onCutting?: (done: number) => void
  /** What viewers have marked, and what happens with it. */
  sponsors?: SponsorPlan
  /** The same while those parts are left out. */
  onRemoving?: (done: number) => void
  /** Saved as one file for each of these chapters. */
  split?: SplitPlan
  /** The same while those files are made. */
  onSplitting?: (done: number) => void
  /** Written into the file. Nothing is written without them. */
  fileDetails?: FileDetails
  chapters?: Chapter[]
  /** The picture that players show. The file stays without one if this is missing. */
  cover?: Cover
  /** What is saved beside the video. */
  extras?: WantedExtras
  subtitles?: WantedSubtitles
  /** Called when the video is good and its subtitles come next. */
  onSubtitles?: () => void
}

export type DownloadResult =
  | (SavedFiles & {
      status: 'saved'
      /** How long the recording of a stream is, as far as that is known. */
      recordedSeconds?: number
      /** What did not work, although the file is good. */
      notes: SavedNote[]
    })
  | { status: 'stopped'; workFolder: string }
  | { status: 'failed'; step: 'download' | 'merge' | 'files'; output: string; workFolder: string }
  | { status: 'failed'; step: 'check'; problem: FileProblem; workFolder: string }

export type FailedDownload = Extract<DownloadResult, { status: 'failed' }>

export interface DownloadRun {
  result: Promise<DownloadResult>
  stop: () => Promise<void>
  /** Ends a recording and saves what there is. Nothing else can be finished early. */
  finish: () => Promise<void>
}

/** Downloads one video and saves it as one file in the chosen folder. */
export function downloadVideo(request: DownloadRequest): DownloadRun {
  const stopping = new AbortController()
  let stopped = false
  let stopCurrent: (() => Promise<void>) | undefined
  let finishRecording: (() => Promise<void>) | undefined
  let isFinishing = false

  const noteFolder = (folder: string) => request.onWorkFolder?.(folder, false)
  const run = async (): Promise<DownloadResult> => {
    const { saveFolder, workFolder: earlier } = request
    let workFolder: string
    if (!earlier) workFolder = await createWorkFolder(saveFolder, noteFolder)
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
      request.onWorkFolder?.(workFolder, true)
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

    const { part, fetchesPart, live } = request
    const fetched = fetchesPart ? part : undefined
    const options = { ...request, workFolder, streams, part: fetched }
    const recording = live && recordLive({ ...options, ...live })
    finishRecording = recording?.finish
    if (isFinishing) await finishRecording?.()
    const fetching = recording ?? (await (request.mergeOnly ? mergeStreams : fetchStreams)(options))
    stopCurrent = fetching.stop
    if (stopped) await fetching.stop()
    const { code, reason, output, startsAt = 0, ...rest } = await fetching.result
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
      onStart: (stop) => {
        stopCurrent = stop
        if (stopped) void stop()
      },
    }
    request.onChecking?.()
    const checked = await checkDownloaded(video, streams !== undefined, !!fetched)
    const { problem } = checked
    video = checked.video
    const whole = fetched ? request : video.request
    if (stopped) return { status: 'stopped', workFolder }
    // FFmpeg ends a part the same way when the connection was lost for good.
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

    const { notes = [], recordedSeconds } = rest
    const result = await finish(video, whole)
    return result.status === 'saved'
      ? { ...result, notes: [...notes, ...result.notes], ...(live && { recordedSeconds }) }
      : result
  }

  /** Changes the good video as the user wants, and saves it. */
  const finish = async (video: MergedVideo, whole: DownloadRequest): Promise<DownloadResult> => {
    const { workFolder, merged } = video
    const isStopped = { status: 'stopped', workFolder } as const
    const { video: finished, notes } = await convert(video, whole)
    if (stopped) return isStopped
    const { split, settings } = finished.request
    let pieces: Awaited<ReturnType<typeof splitVideo>>
    if (split) {
      request.onSplitting?.(0)
      // The chapters need room, and the separate streams have done their work.
      await deleteParts(finished.parts.filter((file) => file !== merged))
      pieces = await splitVideo(finished, split, stopping.signal)
      if (stopped) return isStopped
      notes.push(...(pieces?.notes ?? (['not-split'] as const)))
      if (pieces && !split.keepsWhole) {
        const nothing = { file: finished.merged, found: [] }
        const saved = await saveSplit(pieces, { video: finished, added: nothing }, false)
        return { status: 'saved', ...saved, notes }
      }
    }
    notes.push(...(await addFacts(finished, merged)))
    if (stopped) return isStopped
    const { added, notes: others } = await addRest(finished, stopping.signal, pieces?.subtitles)
    if (stopped) return isStopped
    notes.push(...others)
    const { maxMb } = settings
    // Sites are not always right about their sizes.
    if (maxMb && isOverLimit((await stat(added.file)).size, maxMb)) notes.push('over-limit')
    const saved = pieces
      ? await saveSplit(pieces, { video: finished, added }, true)
      : await saveVideo(finished, added)
    return { status: 'saved', ...saved, notes: [...new Set(notes)] }
  }

  return {
    result: run(),
    stop: async () => {
      stopped = true
      stopping.abort()
      await stopCurrent?.()
    },
    finish: async () => {
      isFinishing = true
      await finishRecording?.()
    },
  }
}
