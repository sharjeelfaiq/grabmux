import type { Video } from '@shared/api'
import { lengthOf, MAX_PARTS, partText, type Part } from '@shared/facts/parts/part'
import { readTime, timeText } from '@shared/common/time-text'
import type { Choices } from '@shared/ui/video/choices'

/** One part as it stands in the two fields. */
export interface Piece {
  start: string
  /** Empty for the end of the video. */
  end: string
  /** The name of the chapter that was chosen. */
  title?: string
}

type PartChoices = Pick<Choices, 'pieces' | 'isExact'>

export const toPieces = (part: Part | undefined): Piece[] =>
  part
    ? [
        {
          start: timeText(part.start),
          end: part.end === null ? '' : timeText(part.end),
          ...(part.title !== undefined && { title: part.title }),
        },
      ]
    : []

const WRONG_TIME = 'Write each time like 1:05 or 1:02:03.'
const WRONG_ORDER = 'The end has to come after the start.'

interface Mistake {
  problem: string
  isInStart: boolean
  isInEnd: boolean
}

const isMistake = (one: Part | Mistake): one is Mistake => 'problem' in one

/** What is wrong with these times and with which one, or the part itself. */
function read({ start: from, end: to, title }: Piece, seconds: number | null): Part | Mistake {
  const start = readTime(from)
  const end = to.trim() === '' ? null : readTime(to)
  if (start === undefined || end === undefined)
    return { problem: WRONG_TIME, isInStart: start === undefined, isInEnd: end === undefined }
  const last = seconds === null ? null : Math.round(seconds)
  const isInStart = last !== null && start >= last
  const isInEnd = last !== null && end !== null && end > last
  if (isInStart || isInEnd)
    return { problem: `This video ends at ${timeText(last)}.`, isInStart, isInEnd }
  if (end !== null && end <= start) return { problem: WRONG_ORDER, isInStart: false, isInEnd: true }
  return { start, end: end === last ? null : end, ...(title !== undefined && { title }) }
}

/** The chosen parts. There are none for the whole video, and none as long as a time is wrong. */
export function partsIn(
  { pieces, isExact }: PartChoices,
  seconds: number | null,
): { parts: Part[]; problem: string | null } {
  const found = pieces.map((piece) => read(piece, seconds))
  const mistake = found.find(isMistake)
  if (mistake) return { parts: [], problem: mistake.problem }
  const parts = found.filter((one): one is Part => !isMistake(one))
  const isWhole = parts.some(({ start, end }) => start === 0 && end === null)
  if (isWhole) return { parts: [], problem: null }
  return {
    parts: parts.map((part) => (isExact ? { ...part, isExact } : part)),
    problem: null,
  }
}

export const countParts = (count: number): string => (count === 1 ? '1 part' : `${count} parts`)

const longest = (parts: readonly Part[], seconds: number | null) =>
  Math.max(...parts.map((part) => lengthOf(part, seconds) ?? 0))
const together = (parts: readonly Part[], seconds: number | null) =>
  parts.reduce((sum, part) => sum + (lengthOf(part, seconds) ?? 0), 0)

/** How much larger all parts are than the longest one. */
export const timesOfLongest = (parts: readonly Part[], seconds: number | null): number =>
  together(parts, seconds) / longest(parts, seconds)

/** The video as if it were only as long as the longest part, so that all sizes are those of a part. */
export function ofPart(video: Video, choices: PartChoices): Video {
  const { durationSeconds: seconds } = video
  const { parts } = partsIn(choices, seconds)
  if (parts.length === 0 || !seconds) return video
  const length = longest(parts, seconds)
  const share = Math.min(1, length / seconds)
  const cut = <T extends { estimatedBytes: number | null }>(one: T): T => ({
    ...one,
    estimatedBytes: one.estimatedBytes && Math.round(one.estimatedBytes * share),
  })
  const { versions, sounds, compatible, audio, audioM4a, ownSounds } = video
  return {
    ...video,
    durationSeconds: length,
    qualities: video.qualities.map(cut),
    compatible: compatible && cut(compatible),
    audio: audio && cut(audio),
    audioM4a: audioM4a && cut(audioM4a),
    ...(ownSounds && {
      ownSounds: Object.fromEntries(
        Object.entries(ownSounds).map(([format, one]) => [format, one && cut(one)]),
      ),
    }),
    ...(sounds && { sounds: sounds.map(cut) }),
    ...(versions && {
      versions: versions.map((one) => ({
        ...cut(one),
        ...(one.leastBytes && { leastBytes: Math.round(one.leastBytes * share) }),
        ...(one.aacBytes && { aacBytes: Math.round(one.aacBytes * share) }),
      })),
    }),
  }
}

/** The step where the user chooses the parts. */
export function partChoices(
  video: Video,
  choices: Choices,
  /** A download that is already in the queue stays one file. */
  hasSeveral: boolean,
) {
  const { pieces, choosePieces, isExact, chooseExact, quality } = choices
  const { durationSeconds: seconds, chapters } = video
  const end = seconds === null ? '' : timeText(Math.round(seconds))
  const shown = pieces.length > 0 ? pieces : [{ start: timeText(0), end }]
  const { parts, problem } = partsIn(choices, seconds)
  /** What stands below its two fields. */
  const problemsOf = (piece: Piece) => {
    const mistake = read(piece, seconds)
    if (!isMistake(mistake)) return { startProblem: null, endProblem: null }
    const { problem, isInStart, isInEnd } = mistake
    return { startProblem: isInStart ? problem : null, endProblem: isInEnd ? problem : null }
  }
  const range =
    seconds && shown.length === 1 && !problem
      ? rangeOf(shown[0]!, Math.round(seconds), (piece) => choosePieces([piece]))
      : null
  const ways = [chapters.length > 0 && 'choose chapters', range && 'drag the ends'].filter(Boolean)
  const all = seconds === null ? '' : ` of ${timeText(Math.round(seconds))}`
  const isChapter = (piece: Piece, chapter: Piece) =>
    piece.start === chapter.start && piece.end === chapter.end
  const change = (index: number, wish: Partial<Piece>) =>
    choosePieces(
      shown.map((piece, i) =>
        // With other times, it is not the chapter any more.
        i === index ? { start: piece.start, end: piece.end, ...wish } : piece,
      ),
    )
  return {
    /** In one line, for the panel of the video. */
    text:
      problem ??
      (parts.length === 0
        ? 'Whole video'
        : parts.length === 1
          ? (parts[0]!.title ?? partText(parts[0]!))
          : countParts(parts.length)),
    problem,
    pieces: shown.map(({ title, ...piece }, index) => ({
      ...piece,
      ...problemsOf(piece),
      name: title ?? (shown.length > 1 ? `Part ${index + 1}` : null),
      suffix: shown.length > 1 ? ` of part ${index + 1}` : '',
      changeStart: (start: string) => change(index, { start }),
      changeEnd: (end: string) => change(index, { end }),
      remove:
        shown.length > 1 ? () => choosePieces(shown.filter((_, other) => other !== index)) : null,
    })),
    /** What an empty field for the end means. */
    end: end || 'End of the video',
    add:
      hasSeveral && pieces.length > 0 && pieces.length < MAX_PARTS && !problem
        ? () => choosePieces([...pieces, { start: pieces.at(-1)!.end || timeText(0), end }])
        : null,
    chapters: chapters.map(({ title, startSeconds, endSeconds }) => {
      const chapter = {
        title: title.slice(0, 200),
        start: timeText(startSeconds),
        end: seconds !== null && endSeconds >= seconds ? end : timeText(endSeconds),
      }
      const isChosen = pieces.some((piece) => isChapter(piece, chapter))
      const others = pieces.filter((piece) => !isChapter(piece, chapter))
      return {
        key: startSeconds,
        title,
        times: `${chapter.start} to ${chapter.end}`,
        isChosen,
        toggle: () =>
          choosePieces(
            isChosen
              ? others
              : hasSeveral
                ? [...others, chapter].slice(-MAX_PARTS).sort(byStart)
                : [chapter],
          ),
      }
    }),
    /** A picture can begin only at certain places. */
    exact: quality.kind === 'audio' ? null : { isOn: isExact, choose: chooseExact },
    /** Below the choices: how much of the video this is. */
    summary:
      problem || parts.length === 0
        ? null
        : `${parts.length > 1 ? `${countParts(parts.length)}, ` : ''}${timeText(Math.round(together(parts, seconds)))}${all}`,
    /** The two ends as shares of the video, to drag them. Only for one part with a known length. */
    range,
    /** How to choose, above the chapters. */
    note: asSentence(`${ways.length > 0 ? `${ways.join(', ')}, or ` : ''}type the times.`),
    done: shown.length > 1 ? 'Use these parts' : 'Use this part',
  }
}

const asSentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

const byStart = (one: Piece, other: Piece) =>
  (readTime(one.start) ?? 0) - (readTime(other.start) ?? 0)

function rangeOf({ start, end }: Piece, seconds: number, choose: (piece: Piece) => void) {
  const from = readTime(start) ?? 0
  const to = end === '' ? seconds : (readTime(end) ?? seconds)
  const within = (time: number, least: number, most: number) =>
    Math.round(Math.min(Math.max(time, least), most))
  // Each end stays at least a second away from the other.
  const [startUntil, endFrom] = [Math.floor(to) - 1, Math.ceil(from) + 1]
  return {
    from,
    to,
    seconds,
    startUntil,
    endFrom,
    moveStart: (time: number) =>
      choose({ start: timeText(within(time, 0, startUntil)), end: timeText(to) }),
    moveEnd: (time: number) =>
      choose({ start: timeText(from), end: timeText(within(time, endFrom, seconds)) }),
  }
}

export const EXACT_NOTE =
  'Takes longer, because the beginning of the picture is converted, or all of it where that is not possible. Otherwise nothing is converted, and the file can begin a few seconds earlier.'
export const ONLY_WHOLE_NOTE =
  'This site does not give out single parts. Grabmux downloads the whole video, cuts out the part and deletes the rest.'
