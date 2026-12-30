import { fitsLength, type FileProblem } from '@shared/backend/engines/check-file'
import { lookInside } from '@shared/backend/engines/look-inside'
import { withCuts } from '@shared/backend/parts/cuts'
import type { DownloadRequest } from './download-video'
import { checkMerged, type MergedVideo } from './finish-video'

/** A file that is much shorter than the site says can be a sample of a video that has to be paid for. */
const LEAST_SHARE = 0.5

/** Checks what was downloaded. Sites are not always right about the length, and then the file decides. */
export async function checkDownloaded(
  video: MergedVideo,
  usedEarlierFiles: boolean,
  /** FFmpeg fetched it, and ends such a file cleanly also when the connection was lost before the end. */
  isPart: boolean,
): Promise<{ video: MergedVideo; problem?: FileProblem }> {
  const { request, merged, parts, isStopped, onStart } = video
  const { programs, log, live } = request
  const problem = await checkMerged(video, usedEarlierFiles)
  const stated = request.video.durationSeconds
  const isOpen = problem ? problem.kind === 'wrong-length' : stated === null
  if (!isOpen || isPart || live || isStopped()) return { video, problem }

  const files = parts.length > 0 ? parts : [merged]
  const inside = await lookInside(programs.ffprobe.path, files, log, onStart)
  if (problem?.kind !== 'wrong-length' || stated === null) {
    return { video, problem: inside.isCutOff ? { kind: 'damaged' } : problem }
  }
  if (!inside.isWhole) return { video, problem }
  // What was read counts, because some files only estimate their length.
  const { seconds } = inside
  if (fitsLength(seconds, stated)) return { video }
  if (seconds < stated && !inside.knowsEnd) return { video, problem }
  if (seconds < stated * LEAST_SHARE) return { video, problem: { ...problem, isWhole: true } }
  log?.write(`The site says ${stated} seconds, but the complete video has ${seconds}`)
  request.onLength?.(seconds)
  return { video: { ...video, request: withLength(request, stated, seconds) } }
}

/** From here on, the download is about a file of this length. */
function withLength(request: DownloadRequest, stated: number, seconds: number): DownloadRequest {
  // The last chapter goes on to the end, wherever that is.
  const upToEnd = <T extends { endSeconds: number }>(chapters: readonly T[]): T[] =>
    chapters.map((chapter, i) =>
      i === chapters.length - 1 && chapter.endSeconds >= stated - 1
        ? { ...chapter, endSeconds: seconds }
        : chapter,
    )
  const { chapters = [], split, extras, cuts } = request
  return {
    ...withCuts(
      {
        ...request,
        chapters: upToEnd(chapters),
        split: split && { ...split, chapters: upToEnd(split.chapters) },
      },
      [{ from: 0, to: seconds }],
    ),
    // It is still the whole video.
    cuts,
    extras: extras && { ...extras, getFacts: () => ({ ...extras.getFacts(), seconds }) },
  }
}
