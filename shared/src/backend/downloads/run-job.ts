import type { Progress } from '@shared/api'
import { usualTracks, type SubtitleChoice, type SubtitleTrack } from '@shared/facts/text/subtitles'
import { isWithoutStreams } from '@shared/facts/video/quality'
import { shownTitle } from '@shared/facts/files/video-name'
import type { JobLog } from '@platform/job-log'
import { repairedSince, type Programs } from '@shared/backend/engines/programs'
import type { Renewal } from '@shared/backend/engines/renewal'
import { engineLine } from '@shared/backend/engines/version'
import { siteOf } from '@shared/facts/sites/sites'
import { detailsOfPart } from '@shared/backend/parts/cut-part'
import {
  downloadVideo,
  type DownloadRequest,
  type DownloadResult,
  type DownloadRun,
} from './download-video'
import { titled } from '@shared/backend/files/file-details'
import type { KeepTexts } from '@shared/backend/text/keep-texts'
import { saveFiles } from './save-files'
import { REPORT_EVERY_MS } from '@shared/facts/downloads/pace'
import type { SpeedLimit } from './fetch-streams'
import { ProgressTracker } from './progress'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import type { Job } from './job'

/** With the title that the user sees. */
export const videoOf = ({
  details: { id, title },
  quality,
}: Job): { id: string; title: string } => ({
  id,
  title: shownTitle({ title, quality }),
})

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
    renewal: Pick<Renewal, 'instead'>
    /** Replaces the waiting times after a lost connection in tests. */
    retrySleep?: string
    keeping: KeepTexts
  }
  log: JobLog
  speedLimit: SpeedLimit | undefined
  pieces: number
  onRefused: () => void
  readAgain: () => Promise<string | undefined>
  onProgress: (progress: Progress) => void
  onWorkFolder: NonNullable<DownloadRequest['onWorkFolder']>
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
        onFetched: options.keeping.hearing(job),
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
      onLength: (seconds) => {
        job.realSeconds = seconds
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
  const run = runTwice(start, programs, async (failed) => {
    // A stream would be another one by now.
    if (isLive) return undefined
    const output = failed.step === 'check' ? '' : failed.output
    const repaired = await repairedSince(programs, output, options.programs)
    if (repaired) {
      log.write('A program of Grabmux was damaged. It is repaired, and this goes on')
      return { programs: repaired }
    }
    if (failed.step !== 'download') return undefined
    const another = await options.renewal.instead(siteOf(details.id), output)
    if (!another) return undefined
    const now = await options.programs()
    log.write(`${engineLine(now.ytDlp.version)}. This goes on with it`)
    return { programs: now, ended: another.ended }
  })
  if (job.mergeOnly) tracker.merging()
  if (isWithoutStreams(job.quality)) tracker.savingFiles()
  const timer = setInterval(report, REPORT_EVERY_MS)
  return { run, stopReports: () => clearInterval(timer) }
}

type Failed = Extract<DownloadResult, { status: 'failed' }>
/** What to try once more with, and who wants to hear how that went. */
type Again = { programs: Programs; ended?: (isGood: boolean) => Promise<void> }

/** Goes on once more from its files if there are other programs now. */
function runTwice(
  start: (programs: Programs, earlier?: { workFolder: string }) => DownloadRun,
  programs: Programs,
  again: (failed: Failed) => Promise<Again | undefined>,
): DownloadRun {
  let isStopped = false
  let run = start(programs)
  const result = async () => {
    const first = await run.result
    if (first.status !== 'failed' || isStopped) return first
    const now = await again(first)
    const { workFolder } = first
    if (!now) return first
    if (isStopped) {
      await now.ended?.(false)
      return { status: 'stopped' as const, workFolder }
    }
    run = start(now.programs, { workFolder })
    const second = await run.result
    await now.ended?.(second.status === 'saved')
    return second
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
