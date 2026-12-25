import type { StartReply } from '@shared/api'
import { checkSaveFolder } from '@platform/saving'
import { timeText } from '@shared/part'
import type { QualityChoice } from '@shared/quality'
import type { BackendOptions } from '../options'
import type { KnownVideo } from '../reading/readings'
import { detailsOfPart, fetchesPart } from '../video/cut-part'
import { downloadSettings } from '../video/download-settings'
import type { VideoDetails } from '../video/parse-details'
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

type JobOptions = Pick<
  BackendOptions,
  'programs' | 'settings' | 'unfinished' | 'ownFolders' | 'fetchCover'
>
type Prepared =
  { ok: true; job: Job; warnings: string[] } | { ok: false; reply: StartReply & { ok: false } }

/** Turns a choice into a job, if there is a folder with enough room for it. */
export async function prepareJob(
  { programs, settings: store, unfinished, ownFolders, fetchCover }: JobOptions,
  { details, infoJson }: KnownVideo,
  { quality, subtitles, place }: DownloadChoice,
): Promise<Prepared> {
  const { part } = quality
  const { durationSeconds } = details
  if (part && durationSeconds !== null && part.start >= durationSeconds) {
    const message = `This video ends at ${timeText(durationSeconds)}, before the part that you chose.`
    return { ok: false, reply: { ok: false, problem: 'wrong-part', message } }
  }
  // The largest size counts for the part.
  const ofPart = detailsOfPart(details, part)
  const canFetch = part !== undefined && fetchesPart(await programs(), details)
  const settings = downloadSettings(
    quality,
    listQualities(details).map((quality) => quality.resolution),
    {
      ...soundOf(details),
      tracks: soundsOf(details),
      versions: listVersions(ofPart),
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
  const needed = spaceFor(details, ofPart, quality, canFetch)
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
      part,
      fetchesPart: canFetch,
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

/** A video that has to be downloaded whole needs room for itself and for the part. */
function spaceFor(
  whole: VideoDetails,
  ofPart: VideoDetails,
  quality: QualityChoice,
  fetchesPart: boolean,
): number | null {
  const needed = estimateSpaceNeeded(ofPart, quality)
  if (!quality.part || fetchesPart) return needed
  const all = estimateSpaceNeeded(whole, quality)
  return all === null || needed === null ? null : all + needed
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
