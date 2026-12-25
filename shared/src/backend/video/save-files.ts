import type { DownloadRequest, DownloadResult, DownloadRun } from './download-video'
import { errorText } from '../error-text'
import { makeExtras, moveExtras } from './extra-files'
import { createWorkFolder } from './fetch-streams'
import { deleteWorkFolder, type MergedVideo } from './finish-video'
import { placeOf } from './list-folder'

/** Saves only what the user wants to have beside a video, and not the video itself. */
export function saveFiles(request: DownloadRequest): DownloadRun {
  let stopped = false
  let stopCurrent: (() => Promise<void>) | undefined

  const run = async (workFolder: string): Promise<DownloadResult> => {
    const video: MergedVideo = {
      ...{ request, workFolder, merged: '', parts: [] },
      isStopped: () => stopped,
      onStart: (stop) => (stopCurrent = stop),
    }
    let output = ''
    try {
      const extras = await makeExtras(video, (problem) => (output = problem))
      if (stopped) return { status: 'stopped', workFolder }
      const files = await moveExtras({ request, extras }, await placeOf(request, 0))
      const [first, ...others] = files
      if (!first) return { status: 'failed', step: 'files', output, workFolder }
      await deleteWorkFolder(workFolder)
      const all = others.length > 0 ? { files } : {}
      return { status: 'saved', file: first.file, ...all, notes: [] }
    } catch (error) {
      return { status: 'failed', step: 'files', output: errorText(error), workFolder }
    }
  }

  const start = async () => {
    // There is nothing in the folder of an earlier attempt that takes long to get again.
    if (request.workFolder) await deleteWorkFolder(request.workFolder)
    const workFolder = await createWorkFolder(request.saveFolder)
    request.onWorkFolder?.(workFolder)
    return run(workFolder)
  }
  return {
    result: start(),
    stop: async () => {
      stopped = true
      await stopCurrent?.()
    },
    finish: () => Promise.resolve(),
  }
}
