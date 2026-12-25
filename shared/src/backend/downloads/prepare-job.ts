import type { StartReply } from '@shared/api'
import { checkSaveFolder } from '@platform/saving'
import type { BackendOptions } from '../options'
import type { KnownVideo } from '../reading/readings'
import { downloadSettings } from '../video/download-settings'
import { fileDetailsOf } from '../video/file-details'
import { folderExists, sizeOf } from '../video/folders'
import {
  estimateSpaceNeeded,
  listQualities,
  listVersions,
  smallestSound,
  soundOf,
  soundsOf,
} from '../video/qualities'
import { isInside } from '../video/work-folder'
import type { DownloadChoice, Job } from './job'

type JobOptions = Pick<BackendOptions, 'settings' | 'unfinished' | 'ownFolders' | 'fetchCover'>
type Prepared =
  { ok: true; job: Job; warnings: string[] } | { ok: false; reply: StartReply & { ok: false } }

/** Turns a choice into a job, if there is a folder with enough room for it. */
export async function prepareJob(
  { settings: store, unfinished, ownFolders, fetchCover }: JobOptions,
  { details, infoJson }: KnownVideo,
  { quality, subtitles, place }: DownloadChoice,
): Promise<Prepared> {
  const settings = downloadSettings(
    quality,
    listQualities(details).map((quality) => quality.resolution),
    {
      ...soundOf(details),
      tracks: soundsOf(details),
      versions: listVersions(details),
      smallSound: smallestSound(details)?.id,
    },
  )
  const saved = store.get()
  const { saveFolder, soundCover, videoCover } = saved
  const fileDetails = saved.fileDetails ? fileDetailsOf(details) : undefined
  const hasCover = settings.expects.video ? videoCover : soundCover !== 'none'
  const cover = hasCover
    ? {
        isSquare: !settings.expects.video && soundCover === 'square',
        get: () => fetchCover(details.id, details.coverUrl),
      }
    : undefined
  const earlier = unfinished.find(details.id, quality)?.folder
  const workFolder = earlier && (await folderExists(earlier)) ? earlier : undefined
  const needed = estimateSpaceNeeded(details, quality)
  const present = workFolder && isInside(workFolder, saveFolder) ? await sizeOf(workFolder) : 0
  const check = await checkSaveFolder(
    saveFolder,
    needed && Math.max(0, needed - present),
    ownFolders,
  )
  if (!check.ok) return { ok: false, reply: check }
  return {
    ok: true,
    job: {
      quality,
      subtitles,
      details,
      infoJson,
      settings,
      fileDetails,
      chapters: saved.chapters ? details.chapters : undefined,
      cover,
      saveFolder,
      naming: saved,
      place,
      workFolder,
    },
    warnings: [settings.message, check.warning].filter((text) => text !== undefined),
  }
}

/** The same job again, only to join the streams that it kept. */
export async function prepareMerge(
  { ownFolders }: Pick<BackendOptions, 'ownFolders'>,
  job: Job | undefined,
): Promise<Prepared> {
  if (!job?.workFolder || !(await folderExists(job.workFolder))) {
    const message = 'The downloaded files are gone. Download the video again.'
    return { ok: false, reply: { ok: false, problem: 'files-missing', message } }
  }
  const check = await checkSaveFolder(job.saveFolder, await sizeOf(job.workFolder), ownFolders)
  if (!check.ok) return { ok: false, reply: check }
  return { ok: true, job: { ...job, mergeOnly: true }, warnings: [] }
}
