import { extname } from 'node:path'
import { fetchStreams, createWorkFolder, findWorkFiles, type FetchOptions } from './fetch-streams'
import { moveWithoutOverwriting, safeFileName } from './file-name'

export interface DownloadRequest extends Omit<FetchOptions, 'workFolder'> {
  video: { id: string; title: string }
  saveFolder: string
}

export type DownloadResult =
  | { status: 'saved'; file: string; workFolder: string }
  | { status: 'stopped'; workFolder: string }
  | { status: 'failed'; step: 'download' | 'merge'; output: string; workFolder: string }

export interface DownloadRun {
  result: Promise<DownloadResult>
  stop: () => Promise<void>
}

/** Downloads one video and saves it as one file in the chosen folder. */
export function downloadVideo(request: DownloadRequest): DownloadRun {
  let stopped = false
  let stopCurrent: (() => Promise<void>) | undefined

  const run = async (): Promise<DownloadResult> => {
    const { settings, video, saveFolder } = request
    const workFolder = await createWorkFolder(saveFolder)
    if (stopped) return { status: 'stopped', workFolder }

    const fetching = fetchStreams({ ...request, workFolder })
    stopCurrent = fetching.stop
    const { code, reason, output } = await fetching.result
    if (reason !== 'exited') return { status: 'stopped', workFolder }

    const { merged } = await findWorkFiles(workFolder, settings.container)
    if (code !== 0 || !merged) {
      const step = /Postprocessing:/.test(output) ? 'merge' : 'download'
      return { status: 'failed', step, output, workFolder }
    }

    const name = safeFileName(video.title, video.id, saveFolder)
    const file = await moveWithoutOverwriting(merged, saveFolder, name, extname(merged))
    return { status: 'saved', file, workFolder }
  }

  return {
    result: run(),
    stop: async () => {
      stopped = true
      await stopCurrent?.()
    },
  }
}
