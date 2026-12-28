import { writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import type { SavedNote } from '@shared/api'
import { joinParts, SPONSOR_NAMES, type SponsorPart } from '@shared/facts/parts/sponsors'
import { openOwnList } from '@shared/backend/engines/file-formats'
import { errorText } from '@shared/backend/common/error-text'
import type { Chapter } from '@shared/backend/files/chapters'
import { cutOut } from './cut-part'
import { withCuts, type Cut } from './cuts'
import { COPY_ALL, argsForEnding } from '@shared/backend/downloads/ffmpeg-args'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { probe } from '@shared/backend/downloads/probe'
import { remakeFile } from '@shared/backend/downloads/remake-file'

/** What happens with the parts that viewers have marked. */
export interface SponsorPlan {
  how: 'mark' | 'remove'
  parts: SponsorPart[]
  /** Why there are none. */
  note?: SavedNote
}

/** Nobody sees a shorter rest. */
const MIN_SECONDS = 1
/** Behind the full picture, so that rounding never leads to the one before it. */
const BEHIND = 0.001

/** The chapters with these parts between them. A video without chapters counts as one. */
export function withMarks(
  chapters: readonly Chapter[],
  parts: readonly SponsorPart[],
  { title, durationSeconds }: { title: string; durationSeconds: number | null },
): Chapter[] {
  const marks: Chapter[] = []
  for (const { kind, start, end } of parts) {
    const startSeconds = Math.max(start, marks.at(-1)?.endSeconds ?? 0)
    const mark = `[SponsorBlock] ${SPONSOR_NAMES[kind]}`
    if (end > startSeconds) marks.push({ title: mark, startSeconds, endSeconds: end })
  }
  const last = durationSeconds ?? marks.at(-1)?.endSeconds ?? 0
  const all = chapters.length > 0 ? chapters : [{ title, startSeconds: 0, endSeconds: last }]
  const others = all.flatMap((chapter) => {
    const rests: Chapter[] = []
    let { startSeconds } = chapter
    for (const mark of marks) {
      if (mark.endSeconds <= startSeconds || mark.startSeconds >= chapter.endSeconds) continue
      rests.push({ ...chapter, startSeconds, endSeconds: mark.startSeconds })
      startSeconds = mark.endSeconds
    }
    return [...rests, { ...chapter, startSeconds }]
  })
  return [...others, ...marks]
    .filter(({ startSeconds, endSeconds }) => endSeconds - startSeconds >= MIN_SECONDS)
    .sort((a, b) => a.startSeconds - b.startSeconds)
}

/** Where a piece of the file can begin, and what FFmpeg has to know about that place. */
interface Start {
  at: number
  /** How long before it the sound begins, or the first picture that is decoded. */
  lead: number
  /** How long pictures are decoded before they are shown. */
  delay: number
}

/** The last full picture before this moment. A file with only sound can begin everywhere. */
async function findStart(video: MergedVideo, moment: number): Promise<Start | undefined> {
  if (!video.request.settings.expects.video) return { at: moment, lead: 0, delay: 0 }
  const { packets } = await probe(video, [
    ...['-read_intervals', `+${moment}%+#60`],
    ...['-show_entries', 'packet=codec_type,pts_time,dts_time'],
  ])
  const of = (type: string) => packets.filter(({ codec_type }) => codec_type === type)
  const [first] = of('video')
  if (first?.pts_time === undefined) return undefined
  const at = Math.min(moment, first.pts_time)
  const shown = of('video').flatMap(({ pts_time }) => pts_time ?? [])
  const inOrder = [...shown].sort((a, b) => a - b)
  // An MKV does not say when a picture is decoded, so their order has to tell it.
  const late = inOrder.map((time, index) => time - shown[index]!)
  const delay = Math.max(at - (first.dts_time ?? at), ...late, 0)
  return { at, delay, lead: Math.max(delay, at - (of('audio')[0]?.pts_time ?? at)) }
}

interface Piece extends Start {
  /** Nothing for the end of the file. */
  to?: number
}

/** What stays of the file. Some parts cannot be left out, because no full picture is behind them. */
async function planPieces(
  video: MergedVideo,
  parts: readonly { start: number; end: number }[],
): Promise<{ pieces: Piece[]; isComplete: boolean }> {
  const { durationSeconds } = video.request.video
  const pieces: Piece[] = []
  let isComplete = true
  let next: Start = { at: 0, lead: 0, delay: 0 }
  for (const { start, end } of parts) {
    if (video.isStopped()) break
    const from = start < MIN_SECONDS ? 0 : start
    if (durationSeconds !== null && end > durationSeconds - MIN_SECONDS) {
      if (from > next.at) pieces.push({ ...next, to: from })
      return { pieces, isComplete }
    }
    const found = await findStart(video, end)
    if (!found || found.at - from < MIN_SECONDS) {
      isComplete = false
      continue
    }
    if (from > next.at) pieces.push({ ...next, to: from })
    next = found
  }
  return { pieces: [...pieces, next], isComplete }
}

/** The list from which FFmpeg joins the pieces, and which pieces of the file those are. */
function listOf(file: string, pieces: readonly Piece[], end: number | null) {
  const delay = Math.max(...pieces.map((piece) => piece.delay))
  const lines = ['ffconcat version 1.0']
  const cuts: Cut[] = []
  for (const [index, { at, to }] of pieces.entries()) {
    lines.push(`file '${file}'`)
    if (at > 0) lines.push(`inpoint ${(at + BEHIND).toFixed(6)}`)
    const following = pieces[index + 1]
    let last = to ?? end ?? Infinity
    if (to !== undefined) {
      lines.push(`outpoint ${(following ? to - delay : to).toFixed(6)}`)
      // The next piece begins with what is decoded before it is shown, and needs room for that.
      if (following) last = to - delay + following.lead
      lines.push(`duration ${(last - at).toFixed(6)}`)
    }
    cuts.push({ from: at, to: last })
  }
  return { text: `${lines.join('\n')}\n`, cuts }
}

/**
 * The same for a file with only sound. FFmpeg would jump to a place some seconds before each piece in
 * it, so each piece becomes a file first. They are small.
 */
async function listOfSound(video: MergedVideo, pieces: readonly Piece[]) {
  const ending = extname(video.merged)
  const lines = ['ffconcat version 1.0']
  for (const [index, { at, to = null }] of pieces.entries()) {
    const name = `piece-${index}${ending}`
    const cut = await cutOut(video, { start: at, end: to }, join(video.workFolder, name))
    if (!cut) throw new Error('A piece of the sound could not be cut out')
    lines.push(`file '${name}'`)
  }
  const end = video.request.video.durationSeconds ?? Infinity
  const cuts = pieces.map(({ at, to }): Cut => ({ from: at, to: to ?? end }))
  return { text: `${lines.join('\n')}\n`, cuts }
}

/**
 * Leaves out the marked parts. Nothing is converted, so what follows can begin at the full picture
 * before the end of a part. Answers with the video as it was where that is not possible.
 */
export async function removeSponsors(
  video: MergedVideo,
): Promise<{ video: MergedVideo; isComplete: boolean }> {
  const { request, workFolder, merged } = video
  const { sponsors, onRemoving, log } = request
  const asItWas = { video, isComplete: false }
  try {
    onRemoving?.(0)
    const { pieces, isComplete } = await planPieces(video, joinParts(sponsors?.parts ?? []))
    const [first] = pieces
    // Nothing is left, or everything.
    if (!first || (pieces.length === 1 && first.at === 0 && first.to === undefined)) return asItWas
    if (video.isStopped()) return asItWas
    const { text, cuts } = request.settings.expects.video
      ? listOf(basename(merged), pieces, request.video.durationSeconds)
      : await listOfSound(video, pieces)
    const list = join(workFolder, 'pieces.txt')
    await writeFile(list, text)
    const ending = extname(merged)
    const shorter = withCuts(request, cuts)
    const file = await remakeFile(
      { ...video, merged: list, request: shorter },
      {
        name: `without-parts${ending}`,
        open: openOwnList,
        args: [...COPY_ALL, '-map_chapters', '-1', ...argsForEnding(ending)],
        onDone: onRemoving,
      },
    )
    if (!file) return asItWas
    const parts = [...video.parts, merged]
    return { video: { ...video, merged: file, parts, request: shorter }, isComplete }
  } catch (error) {
    log?.write(`Sponsor parts: ${errorText(error)}`)
    return asItWas
  }
}
