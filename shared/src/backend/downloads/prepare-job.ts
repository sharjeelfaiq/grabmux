import type { SponsorReply, StartReply } from '@shared/api'
import { checkSaveFolder, takesLargeFiles, workBase } from '@platform/saving'
import { timeText } from '@shared/common/time-text'
import { isWithoutStreams, type QualityChoice } from '@shared/facts/video/quality'
import type { SponsorWish } from '@shared/facts/parts/sponsors'
import type { BackendOptions } from '@shared/backend/options'
import type { KnownVideo } from '@shared/backend/video/readings'
import { detailsOfPart, fetchesPart } from '@shared/backend/parts/cut-part'
import type { Cover } from '@shared/backend/files/cover'
import { factsOf } from '@shared/backend/files/about-files'
import { downloadSettings } from '@shared/backend/video/download-settings'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import { planSplit, shareOf, type SplitPlan } from '@shared/backend/parts/split-video'
import type { SponsorPlan } from '@shared/backend/parts/sponsor-parts'
import { fileDetailsOf, songDetailsOf, titled } from '@shared/backend/files/file-details'
import { folderExists, sizeOf } from '@shared/backend/files/folders'
import {
  listQualities,
  listVersions,
  smallestSound,
  soundOf,
  soundsOf,
} from '@shared/backend/video/qualities'
import { estimateDownload, estimateSpaceNeeded } from '@shared/backend/video/estimate-size'
import { checkFileSize } from './space'
import { isInside } from './work-folder'
import type { DownloadChoice, Job } from './job'

type JobOptions = Pick<
  BackendOptions,
  'programs' | 'settings' | 'unfinished' | 'ownFolders' | 'fetchCover' | 'sponsorBlock'
>
type Prepared =
  { ok: true; job: Job; warnings: string[] } | { ok: false; reply: StartReply & { ok: false } }

/** Turns a choice into a job, if there is a folder with enough room for it. */
export async function prepareJob(
  options: JobOptions,
  { details, infoJson }: KnownVideo,
  { quality: wanted, subtitles, place, folder }: DownloadChoice,
): Promise<Prepared> {
  const quality = details.isPhoto ? { kind: 'photo' as const } : wanted
  const { programs, settings: store, unfinished, ownFolders, sponsorBlock } = options
  const { part } = quality
  const { durationSeconds, isLive } = details
  if (isWithoutStreams(quality))
    return prepareFiles(options, { details, infoJson }, { quality, subtitles, place, folder })
  if (part && durationSeconds !== null && part.start >= durationSeconds) {
    const message = `This video ends at ${timeText(durationSeconds)}, before the part that you chose.`
    return { ok: false, reply: { ok: false, problem: 'wrong-part', message } }
  }
  // The largest size counts for the part.
  const ofPart = detailsOfPart(details, part)
  const split = !part && quality.split ? planSplit(details, quality.split) : undefined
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
  const saveFolder = folder ?? saved.saveFolder
  const sponsors =
    quality.keepsSponsors || isLive
      ? undefined
      : planSponsors(saved.sponsorParts, await sponsorBlock.find(saved, details))
  const called = quality.name ? titled(details, quality.name) : details
  const fileDetails = !saved.fileDetails
    ? undefined
    : settings.expects.video
      ? fileDetailsOf(called)
      : songDetailsOf(called, quality.song, place)
  const earlier = unfinished.find(details.id, quality)?.folder
  // A finished file cannot move from there to a folder on another drive.
  const isNear = earlier !== undefined && (!folder || isInside(earlier, folder))
  const workFolder = isNear && (await folderExists(earlier)) ? earlier : undefined
  if (isLive && workFolder) return { ok: false, reply: RECORDING_LEFT }
  if (isLive && !(await programs()).ytDlp.keep) return { ok: false, reply: NO_RECORDER }
  // Nobody knows how long a stream runs. The recording ends before the drive is full.
  const needed = isLive
    ? ROOM_TO_RECORD
    : spaceFor(details, ofPart, quality, canFetch, split, sponsors)
  const present = workFolder && isInside(workFolder, saveFolder) ? await sizeOf(workFolder) : 0
  const check = await checkSaveFolder(
    saveFolder,
    needed && Math.max(0, needed - present),
    ownFolders,
  )
  if (!check.ok) return { ok: false, reply: check }
  // A phone makes the files of the chapters in its own storage, and only they go to the card.
  const isWhole = !split || workBase(saveFolder) === saveFolder
  const size = isLive || !isWhole ? null : estimateDownload(canFetch ? ofPart : details, quality)
  const fits = await checkFileSize(size, () => takesLargeFiles(saveFolder))
  if (!fits.ok) return { ok: false, reply: fits }
  const getPicture = pictureOf(options, details)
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
      split,
      sponsors,
      fileDetails,
      chapters: saved.chapters ? details.chapters : undefined,
      cover: coverOf(options, { details, settings }, getPicture),
      extras: extrasOf(quality, { details, infoJson }, getPicture),
      saveFolder,
      naming: saved,
      place,
      workFolder,
    },
    warnings: [settings.message, check.warning, quality.split && !split && NO_CHAPTERS].filter(
      (text) => typeof text === 'string',
    ),
  }
}

const ROOM_TO_RECORD = 1_000_000_000
const RECORDING_LEFT = {
  ok: false,
  problem: 'cannot-record',
  message:
    'An earlier recording of this stream is not saved yet. Save or delete it under "Unfinished downloads", then record again.',
} as const
const NO_RECORDER = {
  ok: false,
  problem: 'cannot-record',
  message:
    'Grabmux could not prepare its recorder. Close Grabmux, open it again and try once more.',
} as const

type GetPicture = Cover['get']

/** Both the cover and the file of the picture need it, and the site is asked only once. */
function pictureOf(
  { fetchCover }: Pick<BackendOptions, 'fetchCover'>,
  { id, coverUrls }: VideoDetails,
): GetPicture {
  let found: ReturnType<GetPicture> | undefined
  return () => (found ??= fetchCover(id, coverUrls))
}

/** The picture for the file, as Settings say. */
export function coverOf(
  options: Pick<BackendOptions, 'settings' | 'fetchCover'>,
  { details, settings }: Pick<Job, 'details' | 'settings'>,
  get = pictureOf(options, details),
): Job['cover'] {
  const { soundCover, videoCover } = options.settings.get()
  const hasPicture = settings.expects.video
  if (hasPicture ? !videoCover : soundCover === 'none') return undefined
  return { isSquare: !hasPicture && soundCover === 'square', get }
}

const extrasOf = (
  { kind, extras }: QualityChoice,
  { details, infoJson }: Pick<KnownVideo, 'details' | 'infoJson'>,
  getPicture: GetPicture,
): Job['extras'] => {
  // A photo is fetched like the picture of a video.
  const kinds = kind === 'photo' ? (['picture'] as const) : extras
  return kinds && { kinds, getPicture, getFacts: () => factsOf(details, infoJson) }
}

/** Without the video, a job needs little of the rest. */
async function prepareFiles(
  options: JobOptions,
  { details, infoJson }: Pick<KnownVideo, 'details' | 'infoJson'>,
  { quality, subtitles, place, folder }: DownloadChoice,
): Promise<Prepared> {
  const saved = options.settings.get()
  const saveFolder = folder ?? saved.saveFolder
  const check = await checkSaveFolder(saveFolder, ROOM_FOR_FILES, options.ownFolders)
  if (!check.ok) return { ok: false, reply: check }
  const settings = downloadSettings(quality, [])
  const extras = extrasOf(quality, { details, infoJson }, pictureOf(options, details))
  const workFolder = folder ? undefined : options.unfinished.find(details.id, quality)?.folder
  const job = {
    quality,
    // A preset for the picture alone must not bring those from Settings.
    subtitles: 'hasSubtitles' in quality && quality.hasSubtitles ? subtitles : undefined,
    details,
    infoJson,
    settings,
    extras,
    saveFolder,
    naming: saved,
    place,
    workFolder,
  }
  return { ok: true, job, warnings: check.warning ? [check.warning] : [] }
}
const ROOM_FOR_FILES = 50_000_000

const NO_CHAPTERS = 'This video has no chapters any more, so Grabmux saves it as one file.'

/** Nothing while the user does not want this. Without an answer, the whole video is saved. */
function planSponsors(how: SponsorWish, found: SponsorReply): SponsorPlan | undefined {
  if (how === 'off' || found.status === 'off') return undefined
  if (found.status === 'unreachable') return { how, parts: [], note: 'sponsors-unknown' }
  const { parts } = found
  return { how, parts, ...(parts.length === 0 && { note: 'no-sponsors' as const }) }
}

/** A video that has to be downloaded whole needs room for itself and for the part. */
function spaceFor(
  whole: VideoDetails,
  ofPart: VideoDetails,
  quality: QualityChoice,
  fetchesPart: boolean,
  split: SplitPlan | undefined,
  sponsors: SponsorPlan | undefined,
): number | null {
  const isShortened = sponsors?.how === 'remove' && sponsors.parts.length > 0
  // The shorter file is made while the longer one is still there.
  const copy = isShortened ? estimateDownload(ofPart, quality) : 0
  const saved = estimateSpaceNeeded(ofPart, quality)
  const needed = saved === null || copy === null ? null : saved + copy
  if (split) {
    const bytes = estimateDownload(whole, quality)
    // The files of the chapters are made while the whole video is still there.
    if (bytes === null || needed === null) return null
    return needed + bytes * shareOf(split, whole.durationSeconds)
  }
  if (!quality.part || fetchesPart) return needed
  const all = estimateSpaceNeeded(whole, quality)
  return all === null || needed === null ? null : all + needed
}

/** The same job again, only to join the streams that it kept. */
export async function prepareMerge(
  { settings, ownFolders }: Pick<BackendOptions, 'settings' | 'ownFolders'>,
  job: Job | undefined,
): Promise<Prepared> {
  if (!job?.workFolder || !(await folderExists(job.workFolder))) {
    const message = 'The downloaded files are gone. Download the video again.'
    return { ok: false, reply: { ok: false, problem: 'files-missing', message } }
  }
  // If a recording could not be saved, the user may have chosen another folder for it.
  const saveFolder = job.details.isLive ? settings.get().saveFolder : job.saveFolder
  const check = await checkSaveFolder(saveFolder, await sizeOf(job.workFolder), ownFolders)
  if (!check.ok) return { ok: false, reply: check }
  return { ok: true, job: { ...job, saveFolder, mergeOnly: true }, warnings: [] }
}
