import type { Progress } from '@shared/api'
import { usualTracks, type SubtitleChoice, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { isWithoutStreams } from '@shared/facts/video/quality'
import { shownTitle } from '@shared/facts/files/video-name'
import type { JobLog } from '@platform/job-log'
import { repairedSince, type Programs } from '@shared/backend/engines/programs'
import { detailsOfPart } from '@shared/backend/parts/cut-part'
import { downloadVideo, type DownloadRequest, type DownloadRun } from './download-video'
import { titled } from '@shared/backend/files/file-details'
import { saveFiles } from '@shared/backend/files/save-files'
import { REPORT_EVERY_MS } from '@shared/facts/downloads/pace'
import type { SpeedLimit } from './fetch-streams'
import { ProgressTracker } from './progress'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import type { Job } from './job'

/** What the user sees as the title of what is saved. */
export const titleOf = ({ details: { title }, quality }: Job): string =>
  shownTitle({ title, quality })

/** The file has the title that the user has written. What only the site says about a song is not a wish. */
function withTitle({ details, quality }: Job): DownloadRequest['video'] {
  const { song, name } = quality
  if (name) return titled(details, name)
  const usual = details.song
  if (!song || !usual || song.title === usual.title) return details
  return titled(details, song.title)
}

interface JobRun {
  programs: Programs
  options: {
    /** Looks whether one of them is damaged, and repairs it. */
    programs: () => Promise<Programs>
    /** Replaces the waiting times after a lost connection in tests. */
    retrySleep?: string
  }
  log: JobLog
  speedLimit: SpeedLimit | undefined
  pieces: number
  onRefused: () => void
  readAgain: () => Promise<string | undefined>
  onProgress: (progress: Progress) => void
  /** Called with the folder for the partial files, as soon as it is known. */
  onWorkFolder: (folder: string) => void
  onPlaced: (file: string) => void
}

/** Starts a job and reports how far it is, until stopReports is called. */
export function runJob(
  job: Job,
  { programs, options, log, speedLimit, onProgress, onWorkFolder, ...how }: JobRun,
): { run: DownloadRun; stopReports: () => void } {
  const { details, part, fetchesPart, settings, split, sponsors } = job
  const isMadeAgain =
    split !== undefined ||
    (sponsors?.how === 'remove' && sponsors.parts.length > 0) ||
    settings.makes !== undefined ||
    (part?.isExact === true && settings.expects.video)
  const tracker = new ProgressTracker(
    detailsOfPart(details, fetchesPart ? part : undefined),
    isMadeAgain,
  )
  const isLive = details.isLive === true
  const report = () => {
    const progress = tracker.current
    const isLimited = /^(video|audio)$/.test(progress.step) && speedLimit?.lifted.aborted === false
    onProgress({ ...progress, ...(isLimited && { speedLimit: speedLimit.megabytes }) })
  }
  speedLimit?.lifted.addEventListener('abort', report, { once: true })
  const start = (programs: Programs, earlier?: { workFolder: string }) =>
    (isWithoutStreams(job.quality) ? saveFiles : downloadVideo)({
      ...job,
      ...how,
      ...earlier,
      programs,
      video: withTitle(job),
      live: isLive
        ? {
            limit: job.quality.limit,
            onRecorded: (recorded) => {
              tracker.recording(recorded)
              report()
            },
            onJoining: () => {
              tracker.merging()
              report()
            },
          }
        : undefined,
      subtitles: job.subtitles && {
        ...findTracks(job.details, job.subtitles),
        format: job.subtitles.format,
        // A file with only sound has no picture to show them on.
        embed: job.subtitles.embed && job.quality.kind !== 'audio',
      },
      retrySleep: options.retrySleep,
      speedLimit,
      log,
      onLine: (line) => {
        if (tracker.read(line)) report()
      },
      onWorkFolder,
      onRestart: (reason) => {
        tracker.restart(reason)
        report()
      },
      onChecking: () => {
        tracker.checking()
        report()
      },
      onConverting: (done) => {
        if (tracker.converting(done)) report()
      },
      onCutting: (done) => {
        if (tracker.converting(done, 'cutting')) report()
      },
      onRemoving: (done) => {
        if (tracker.converting(done, 'removing')) report()
      },
      onSplitting: (done) => {
        if (tracker.converting(done, 'splitting')) report()
      },
      onSubtitles: () => {
        tracker.savingSubtitles()
        report()
      },
    })
  const run = runRepaired(start, programs, async (output) => {
    const repaired = isLive ? undefined : await repairedSince(programs, output, options.programs)
    if (repaired) log.write('A program of Grabmux was damaged. It is repaired, and this goes on')
    return repaired
  })
  if (job.mergeOnly) tracker.merging()
  if (isWithoutStreams(job.quality)) tracker.savingFiles()
  const timer = setInterval(report, REPORT_EVERY_MS)
  return { run, stopReports: () => clearInterval(timer) }
}

/** Goes on once more from its files if a program was damaged meanwhile. */
function runRepaired(
  start: (programs: Programs, earlier?: { workFolder: string }) => DownloadRun,
  programs: Programs,
  repaired: (output: string) => Promise<Programs | undefined>,
): DownloadRun {
  let isStopped = false
  let run = start(programs)
  const result = async () => {
    const first = await run.result
    if (first.status !== 'failed' || isStopped) return first
    const now = await repaired(first.step === 'check' ? '' : first.output)
    const { workFolder } = first
    if (!now) return first
    if (isStopped) return { status: 'stopped' as const, workFolder }
    run = start(now, { workFolder })
    return run.result
  }
  return {
    result: result(),
    stop: () => {
      isStopped = true
      return run.stop()
    },
    finish: () => run.finish(),
  }
}

/** YouTube may have removed a language since it was chosen. Then it is reported as missing. */
function findTracks(
  { subtitles, translations }: VideoDetails,
  { languages, isUsual }: SubtitleChoice,
): { tracks: SubtitleTrack[]; notOffered?: string[] } {
  if (isUsual) {
    const { found, missing } = usualTracks(subtitles, languages)
    return { tracks: found, notOffered: missing }
  }
  const all = [...subtitles, ...translations]
  const unknown = (id: string) => ({ id, name: id, isAutomatic: false })
  return { tracks: languages.map((id) => all.find((track) => track.id === id) ?? unknown(id)) }
}
