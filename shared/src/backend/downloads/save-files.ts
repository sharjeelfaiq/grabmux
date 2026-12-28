import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { trackName } from '@shared/facts/text/subtitles'
import type { DownloadRequest, DownloadResult, DownloadRun } from './download-video'
import { errorText } from '@shared/backend/common/error-text'
import { makeExtras, moveExtras } from '@shared/backend/files/extra-files'
import { createWorkFolder } from '@shared/backend/files/folders'
import { INFO_FILE } from '@shared/backend/engines/yt-dlp'
import { deleteWorkFolder, type MergedVideo } from './finish-video'
import { placeOf } from '@shared/backend/files/list-folder'
import {
  fetchSubtitles,
  longestSuffix,
  saveSubtitles,
  subtitleResult,
} from '@shared/backend/text/subtitles'

/** For classify-failure.ts. */
const NO_PHOTO = 'The site did not send the photo'

/** Saves only what the user wants to have beside a video, and not the video itself. */
export function saveFiles(request: DownloadRequest): DownloadRun {
  let stopped = false
  let stopCurrent: (() => Promise<void>) | undefined

  const run = async (workFolder: string): Promise<DownloadResult> => {
    const video: MergedVideo = {
      ...{ request, workFolder, merged: '', parts: [] },
      isStopped: () => stopped,
      onStart: (stop) => {
        stopCurrent = stop
        // The user stopped it between two programs.
        if (stopped) void stop()
      },
    }
    let output = ''
    try {
      const { subtitles: wanted, infoJson } = request
      if (wanted) await writeFile(join(workFolder, INFO_FILE), infoJson)
      const found =
        wanted &&
        (await fetchSubtitles({ ...video, ...request, workFolder }, { ...wanted, embed: false }))
      const extras = stopped ? [] : await makeExtras(video, (problem) => (output = problem))
      if (stopped) return { status: 'stopped', workFolder }
      const place = await placeOf(request, longestSuffix(wanted?.tracks ?? []))
      const texts = found ? await saveSubtitles(found.files, place) : []
      const files = [
        ...texts.map(({ track, file }) => ({ title: `Subtitles: ${trackName(track)}`, file })),
        ...(await moveExtras({ request, extras }, place)),
      ]
      const [first, ...others] = files
      if (!first && request.video.isPhoto) output ||= NO_PHOTO
      if (!first)
        return {
          status: 'failed',
          step: 'files',
          output: output || (found?.output ?? ''),
          workFolder,
        }
      await deleteWorkFolder(workFolder)
      const all = others.length > 0 ? { files } : {}
      const saved = texts.map(({ track }) => track)
      const subtitles =
        wanted && subtitleResult({ ...wanted, embed: false }, saved, 'alone', found ?? {})
      return {
        status: 'saved',
        file: first.file,
        ...all,
        ...(subtitles && { subtitles }),
        notes: extras.length < (request.extras?.kinds.length ?? 0) ? ['no-extras'] : [],
      }
    } catch (error) {
      return { status: 'failed', step: 'files', output: errorText(error), workFolder }
    }
  }

  const start = async () => {
    // There is nothing in the folder of an earlier attempt that takes long to get again.
    if (request.workFolder) await deleteWorkFolder(request.workFolder)
    const workFolder = await createWorkFolder(request.saveFolder, (folder) =>
      request.onWorkFolder?.(folder, false),
    )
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
