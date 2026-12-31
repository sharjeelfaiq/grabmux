import type { DownloadEvent } from '@shared/api'
import { EXTRA_NAMES } from '@shared/facts/video/extras'
import { FAILURES } from '@shared/facts/problems/failures'
import { siteOf } from '@shared/facts/sites/sites'
import { isWithoutStreams, withOwnPieces, withSplit } from '@shared/facts/video/quality'
import type { JobLog } from '@platform/job-log'
import { savedBytes } from '@platform/saving'
import { errorText } from '@shared/backend/common/error-text'
import { folderExists } from '@shared/backend/files/folders'
import type { Logs } from '@shared/backend/problems/logs'
import type { BackendOptions } from '@shared/backend/options'
import { classifyFailure } from '@shared/backend/engines/classify-failure'
import type { DownloadResult } from './download-video'
import { failureKind } from './failure-kind'
import { findWorkFiles } from './fetch-streams'
import type { Job } from './job'
import { discard } from './unfinished-files'
import type { KeepTexts } from '@shared/backend/text/keep-texts'

export type EndOptions = Pick<
  BackendOptions,
  'settings' | 'history' | 'pictures' | 'unfinished'
> & {
  keeping: KeepTexts
}
type Result<S extends DownloadResult['status']> = Extract<DownloadResult, { status: S }>

/** A download that is running. */
export interface RunningJob {
  jobId: string
  job: Job
  log: JobLog
  /** Where its partial files are, once that is known. */
  workFolder?: string
  keepPartialFiles: boolean
  /** The queue decides for itself what has failed for good. */
  isQueued: boolean
  /** Stopped only until the connection costs no data. */
  waits?: boolean
}

/** What stays known about jobs that have ended, by job. */
export interface EndedJobs {
  savedFiles: Map<string, string>
  /** Failed jobs whose streams were kept. */
  mergeable: Map<string, Job>
}

/** Waits for the end of a job, tidies up after it and says how it ended. Never throws. */
export async function endOfJob(
  options: EndOptions,
  running: RunningJob,
  resultOfRun: Promise<DownloadResult>,
  ended: EndedJobs,
  logs: Logs,
): Promise<DownloadEvent> {
  const { jobId, job, log } = running
  try {
    const result = await resultOfRun
    if (result.status === 'saved') return await saved(options, running, ended, result)
    if (result.status === 'failed') return await failed(options, running, ended, logs, result)
    if (!running.keepPartialFiles) await discard(options.unfinished, result.workFolder)
    return { type: 'cancelled', jobId, waits: running.waits }
  } catch (error) {
    const output = errorText(error)
    log.write(output)
    const failure = await logs.failure(classifyFailure(output), log, job.details.id)
    const folder = options.unfinished.find(job.details.id, job.quality)?.folder
    const canResume = !job.details.isLive && folder !== undefined && (await folderExists(folder))
    return { type: 'failed', jobId, failure, canResume, canMergeAgain: false }
  }
}

/** The internet was lost, so the download waits for it if it can. Otherwise the site is the reason. */
export function afterLoss(
  event: DownloadEvent,
  { jobId, job, isQueued }: RunningJob,
  mayWait: (job: Job, isQueued: boolean) => boolean,
): DownloadEvent {
  if (event.type !== 'failed' || event.failure.kind !== 'network') return event
  // Later the stream would be another one, and joining needs no internet.
  if (job.details.isLive || job.mergeOnly) return event
  if (mayWait(job, isQueued)) return { type: 'cancelled', jobId, waits: true }
  return { ...event, failure: { ...event.failure, kind: 'server' } }
}

async function saved(
  { settings, history, pictures, unfinished, keeping }: EndOptions,
  { jobId, job, log, workFolder }: RunningJob,
  { savedFiles }: EndedJobs,
  { file, files, cuts, subtitles, notes, recordedSeconds }: Result<'saved'>,
): Promise<DownloadEvent> {
  savedFiles.set(jobId, file)
  const finishedAt = new Date()
  const isOriginal = notes.includes('original-sound')
  const quality = isOriginal ? withOwnPieces({ kind: 'audio' }, job.quality) : job.quality
  // A picture alone has no length.
  const details =
    job.details.isLive || isWithoutStreams(job.quality)
      ? { ...job.details, durationSeconds: recordedSeconds ?? null }
      : { ...job.details, durationSeconds: job.realSeconds ?? job.details.durationSeconds }
  const isSplit = job.split !== undefined && !notes.includes('not-split')
  const usedQuality = isSplit ? quality : withSplit(quality, undefined)
  const list = () => {
    const id = history.add(details, usedQuality, file, files, finishedAt, cuts)
    history.collections.put(job.place?.collection ?? null, [id])
    void pictures.save(job.details.id)
  }
  try {
    list()
    if (workFolder) unfinished.forget(workFolder)
    settings.placed = null
  } catch (error) {
    // The video is saved, and that matters more than the list. See placed.ts for the next start.
    const reason = errorText(error)
    log.write(`History: ${reason}`)
    if (!isListed(history, file)) {
      history.addLater(list)
      notes.push(classifyFailure(reason) === 'disk-full' ? 'not-listed-full' : 'not-listed')
    }
  }
  keeping.saved(job)
  const missing = (job.quality.extras ?? []).filter(
    (one) => !files?.some(({ title }) => title === EXTRA_NAMES[one]),
  )
  if (!isWithoutStreams(job.quality) && missing.length > 0) notes.push('no-extras')
  const sizes = await Promise.all((files ?? [{ file }]).map((one) => savedBytes(one.file)))
  const bytes = sizes.reduce<number>((sum, size) => sum + (size ?? 0), 0)
  return { type: 'finished', jobId, file, bytes, files: files?.length, subtitles, notes }
}

const isListed = (history: EndOptions['history'], file: string): boolean => {
  try {
    return history.list().some((one) => one.file === file)
  } catch {
    return false
  }
}

async function failed(
  { unfinished }: EndOptions,
  { jobId, job, log }: RunningJob,
  { mergeable }: EndedJobs,
  logs: Logs,
  result: Result<'failed'>,
): Promise<DownloadEvent> {
  if (result.step === 'check') log.write(`Check: ${JSON.stringify(result.problem)}`)
  const kind = await failureKind(result, siteOf(job.details.id))
  const isDamaged = kind === 'merge' || kind === 'check'
  const { workFolder } = result
  // What was recorded cannot be downloaded again, whatever went wrong after it.
  const { isLive } = job.details
  const canMergeAgain = isLive
    ? await hasRecording(workFolder)
    : isDamaged && (await hasStreams(workFolder))
  if (canMergeAgain) mergeable.set(jobId, { ...job, workFolder })
  // Trying again cannot help or begins again, so the unfinished files have no use.
  const isOnlyFiles = isWithoutStreams(job.quality)
  const isUseless =
    FAILURES[kind].next === 'another-link' || job.fetchesPart || isLive || isOnlyFiles
  if (!canMergeAgain && (isUseless || isDamaged)) {
    await discard(unfinished, workFolder).catch(() => undefined)
  }
  const canResume = !isDamaged && !isUseless
  const failure = await logs.failure(kind, log, job.details.id)
  return { type: 'failed', jobId, failure, canResume, canMergeAgain }
}

const filesIn = (workFolder: string) =>
  findWorkFiles(workFolder, { container: null }).catch(() => ({ streams: [], merged: undefined }))

const hasStreams = async (workFolder: string): Promise<boolean> =>
  (await filesIn(workFolder)).streams.length >= 2

/** Its tracks are deleted once the file made of them is complete. */
const hasRecording = async (workFolder: string): Promise<boolean> => {
  const { streams, merged } = await filesIn(workFolder)
  return streams.length > 0 || merged !== undefined
}
