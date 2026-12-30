import { dirname } from 'node:path'
import type { JobLog } from '@platform/job-log'
import { runWatched } from '@shared/backend/common/run-watched'
import { HARMLESS } from './check-file'
import { openFile } from './file-formats'

/** What a file says about itself when it is read from start to end. */
interface Inside {
  /** How long the picture and the sound really are. */
  seconds: number
  /** Its end is missing for sure, or nothing in it can be read. */
  isCutOff: boolean
  /** Nothing is missing, as far as the file can tell. */
  isWhole: boolean
  /** It would tell if its end was missing. */
  knowsEnd: boolean
}

/** Picture and sound rarely end in the same moment, and the length in a file is rounded. */
const MAX_APART_SECONDS = 2
const ENDS_EARLY = /ended prematurely|partial file/i
/**
 * These say at their beginning how long they are. Of others, like Ogg and raw AAC, a piece looks complete.
 * A raw MPEG-TS does so too, but there yt-dlp stops when a piece is missing.
 */
const SAY_THEIR_LENGTH = /^(mov|matroska|flac|flv|avi|mp3)\b/
const IS_TRUSTED = /^mpegts\b/
const IS_GUESSED = /Estimating duration from bitrate/i

interface Track {
  start: number
  end: number
  /** The longest time for which nothing is there. */
  gap: number
}

/** The parts of a line of FFprobe, like "packet|stream_index=0|pts_time=1.5". */
const factsIn = (line: string) =>
  Object.fromEntries(line.split('|').map((part) => part.split('=') as [string, string?]))

/** Reads all packets without decoding them. One pass is enough for the length, the holes and the faults. */
async function readTracks(
  ffprobe: string,
  file: string,
  log?: JobLog,
  onStart?: (stop: () => Promise<void>) => void,
) {
  const tracks = new Map<string, Track>()
  const kept: Track[] = []
  let stated: number | undefined
  let format = ''
  let isGuessed = false
  let faults: string[] = []
  const program = runWatched({
    folder: dirname(file),
    file: ffprobe,
    args: [
      ...['-v', 'level+warning', '-of', 'compact', '-show_entries'],
      'packet=stream_index,pts_time,duration_time:stream=index,codec_type:stream_disposition=attached_pic:format=format_name,duration',
      ...openFile(file),
    ],
    log,
    shouldLog: (_, source) => source === 'stderr',
    beforeAgain: () => {
      tracks.clear()
      faults = []
      return Promise.resolve()
    },
    onLine: (line, source) => {
      if (source === 'stderr') {
        isGuessed ||= IS_GUESSED.test(line)
        if (/\[(error|fatal|panic)\]/.test(line) && !HARMLESS.test(line)) faults.push(line)
        return
      }
      const facts = factsIn(line)
      if (line.startsWith('packet|')) {
        const at = Number(facts['pts_time'])
        if (!Number.isFinite(at)) return
        const end = at + (Number(facts['duration_time']) || 0)
        const id = facts['stream_index'] ?? ''
        const track = tracks.get(id)
        if (!track) return void tracks.set(id, { start: at, end, gap: 0 })
        track.gap = Math.max(track.gap, at - track.end)
        track.start = Math.min(track.start, at)
        track.end = Math.max(track.end, end)
      } else if (line.startsWith('stream|')) {
        // A cover picture is listed as video but is not one.
        if (!/^(video|audio)$/.test(facts['codec_type'] ?? '')) return
        if (facts['disposition:attached_pic'] === '1') return
        kept.push(tracks.get(facts['index'] ?? '') ?? { start: 0, end: 0, gap: 0 })
      } else if (line.startsWith('format|')) {
        stated = Number(facts['duration']) || undefined
        format = facts['format_name'] ?? ''
      }
    },
  })
  onStart?.(program.stop)
  const { code } = await program.finished
  const saysLength = stated !== undefined && SAY_THEIR_LENGTH.test(format) && !isGuessed
  return {
    tracks: kept,
    // Subtitles can go on after the picture, and the stated length counts them.
    lastEnd: Math.max(0, ...[...tracks.values()].map(({ end }) => end)),
    stated: saysLength ? stated : undefined,
    knowsEnd: saysLength || IS_TRUSTED.test(format),
    faults,
    isRead: code === 0,
  }
}

/**
 * Looks whether files are complete without asking the site. They are the streams of one video, before
 * they were joined, because joining hides that one of them was cut off.
 */
export async function lookInside(
  ffprobe: string,
  files: readonly string[],
  log?: JobLog,
  onStart?: (stop: () => Promise<void>) => void,
): Promise<Inside> {
  let isCutOff = false
  let isWhole = files.length > 0
  let knowsEnd = true
  const ends: number[] = []
  for (const file of files) {
    const read = await readTracks(ffprobe, file, log, onStart)
    const { tracks, lastEnd, stated, faults, isRead } = read
    knowsEnd &&= read.knowsEnd
    const start = Math.min(...tracks.map((track) => track.start))
    // Some files count from their first picture, and others from zero.
    const isShort =
      stated !== undefined && stated - Math.max(lastEnd, lastEnd - start) > MAX_APART_SECONDS
    const isEmpty = !isRead || tracks.length === 0
    isCutOff ||= isEmpty || isShort || faults.some((line) => ENDS_EARLY.test(line))
    const hasHole = tracks.some(({ gap }) => gap > MAX_APART_SECONDS)
    if (faults.length > 0 || hasHole) isWhole = false
    ends.push(...tracks.map((track) => track.end - Math.max(0, start)))
  }
  const seconds = Math.max(0, ...ends)
  if (seconds - Math.min(...ends) > MAX_APART_SECONDS) isWhole = false
  return { seconds, isCutOff, isWhole: isWhole && !isCutOff, knowsEnd }
}
