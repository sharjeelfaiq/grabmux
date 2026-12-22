import { rm } from 'node:fs/promises'
import { extname } from 'node:path'
import { checkFile, type FileProblem } from './check-file'
import { fetchStreams, createWorkFolder, findWorkFiles, type FetchOptions } from './fetch-streams'
import { moveWithoutOverwriting, safeFileName } from './file-name'
import { mergeStreams } from './merge-streams'
import { isInside, moveWorkFolder, trimUnfinished } from './work-folder'

export interface DownloadRequest extends Omit<FetchOptions, 'workFolder'> {
  video: { id: string; title: string; durationSeconds: number | null }
  saveFolder: string
  /** The folder of an earlier attempt, to go on from where that one stopped. */
  workFolder?: string
  /** Only joins the streams that are already in that folder. */
  mergeOnly?: boolean
  /** Called when the merged file is about to be checked. */
  onChecking?: () => void
}

export type DownloadResult =
  | { status: 'saved'; file: string }
  | { status: 'stopped'; workFolder: string }
  | { status: 'failed'; step: 'download' | 'merge'; output: string; workFolder: string }
  | { status: 'failed'; step: 'check'; problem: FileProblem; workFolder: string }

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
      if (earlier) await trimUnfinished(workFolder)
      return await downloadInto(workFolder)
    } catch (error) {
      // The folder can disappear or be locked at any moment.
      const output = error instanceof Error ? error.message : String(error)
      request.log?.write(output)
      return { status: 'failed', step: 'download', output, workFolder }
    }
  }

  const downloadInto = async (workFolder: string): Promise<DownloadResult> => {
    const { settings, video, saveFolder } = request
    if (stopped) return { status: 'stopped', workFolder }

    const make = request.mergeOnly ? mergeStreams : fetchStreams
    const fetching = await make({ ...request, workFolder })
    stopCurrent = fetching.stop
    if (stopped) await fetching.stop()
    const { code, reason, output } = await fetching.result
    if (reason !== 'exited') return { status: 'stopped', workFolder }

    const { merged } = await findWorkFiles(workFolder, settings.container)
    if (code !== 0 || !merged) {
      const isMerge = request.mergeOnly || /Postprocessing:/.test(output)
      const step = isMerge ? 'merge' : 'download'
      return { status: 'failed', step, output, workFolder }
    }

    request.onChecking?.()
    const problem = await checkFile(
      request.programs.ffprobe.path,
      merged,
      { ...settings.expects, durationSeconds: video.durationSeconds },
      request.log,
      (stop) => (stopCurrent = stop),
    )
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
