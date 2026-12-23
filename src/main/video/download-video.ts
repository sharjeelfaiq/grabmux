import { rm } from 'node:fs/promises'
import { extname } from 'node:path'
import type { RestartReason } from '@shared/api'
import type { FailureKind } from '@shared/failures'
import { checkFile, isDamagedInside, type FileProblem } from './check-file'
import { classifyFailure } from './classify-failure'
import { fetchStreams, createWorkFolder, findWorkFiles, type FetchOptions } from './fetch-streams'
import { moveWithoutOverwriting, safeFileName } from './file-name'
import { mergeStreams } from './merge-streams'
import { folderExists, isTooFull } from './save-folder'
import { checkEarlierFiles, emptyWorkFolder, isInside, moveWorkFolder } from './work-folder'

export interface DownloadRequest extends Omit<FetchOptions, 'workFolder'> {
  video: { id: string; title: string; durationSeconds: number | null }
  saveFolder: string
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
}

export type DownloadResult =
  | { status: 'saved'; file: string }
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
      const output = error instanceof Error ? error.message : String(error)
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
    const { settings, video, saveFolder } = request
    if (stopped) return { status: 'stopped', workFolder }

    const make = request.mergeOnly ? mergeStreams : fetchStreams
    const fetching = await make({ ...request, workFolder, streams })
    stopCurrent = fetching.stop
    if (stopped) await fetching.stop()
    const { code, reason, output } = await fetching.result
    if (reason !== 'exited') return { status: 'stopped', workFolder }

    const { merged, streams: parts } = await findWorkFiles(workFolder, settings.container)
    if (code !== 0 || !merged) {
      const isMerge = request.mergeOnly || /Postprocessing:/.test(output)
      const step = isMerge ? 'merge' : 'download'
      return { status: 'failed', step, output, workFolder }
    }

    request.onChecking?.()
    const onStart = (stop: () => Promise<void>) => (stopCurrent = stop)
    const { ffmpeg, ffprobe } = request.programs
    const expected = { ...settings.expects, durationSeconds: video.durationSeconds }
    let problem = await checkFile(ffprobe.path, merged, expected, request.log, onStart)
    // Files from before an interruption can have damaged places that a merge hides.
    if (streams && !problem && !stopped) {
      const files = parts.length > 0 ? parts : [merged]
      if (await isDamagedInside(ffmpeg.path, files, request.log, onStart)) {
        problem = { kind: 'damaged' }
      }
    }
    if (stopped) return { status: 'stopped', workFolder }
    if (problem) return { status: 'failed', step: 'check', problem, workFolder }

    const name = safeFileName(video.title, video.id, saveFolder)
    const file = await moveWithoutOverwriting(merged, saveFolder, name, extname(merged))
    // The video is safe now, so a leftover folder is not worth an error.
    await rm(workFolder, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined)
    return { status: 'saved', file }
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
