import { mkdir, rm } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { deleteSaved, workBase } from '@platform/saving'
import type { SavedNote } from '@shared/api'
import { canSplit, wantedChapters, type Split } from '@shared/facts/parts/split'
import type { FileCuts } from '@shared/facts/parts/place-in-file'
import { errorText } from '@shared/backend/common/error-text'
import { moveExtras } from '@shared/backend/files/extra-files'
import type { Chapter } from '@shared/backend/files/chapters'
import { cutOut } from './cut-part'
import {
  checkMerged,
  cutsOf,
  deleteParts,
  deleteWorkFolder,
  moveVideo,
  type AddedSubtitles,
  type MergedVideo,
  type SavedFiles,
} from '@shared/backend/downloads/finish-video'
import { addFacts, addRest } from '@shared/backend/downloads/improve-video'
import { folderOfChapters, nameOfChapter, placeOf } from '@shared/backend/files/list-folder'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import {
  fetchSubtitles,
  longestSuffix,
  subtitleResult,
  type FetchedSubtitles,
} from '@shared/backend/text/subtitles'

interface NumberedChapter extends Chapter {
  /** Its place among all chapters of the video, also when others are left out: 03. */
  number: string
}

/** What a video is split into. */
export interface SplitPlan {
  chapters: NumberedChapter[]
  keepsWhole: boolean
}

/** One of the files that a video became. */
export interface SavedPiece {
  title: string
  file: string
}

/** A finished file that is still in the job's folder. */
interface Piece {
  title: string
  video: MergedVideo
  added: AddedSubtitles
  /** Without one, it is the whole video. */
  number?: string
}

interface Pieces {
  pieces: Piece[]
  notes: SavedNote[]
  /** Those of the whole video. */
  subtitles?: FetchedSubtitles
}

/** Nothing if this video has no chapters to split it into. */
export function planSplit(
  { chapters }: Pick<VideoDetails, 'chapters'>,
  split: Split,
): SplitPlan | undefined {
  if (!canSplit(chapters)) return undefined
  const digits = Math.max(2, String(chapters.length).length)
  const numbered = chapters.map((chapter, index) => ({
    ...chapter,
    number: String(index + 1).padStart(digits, '0'),
  }))
  const wanted = wantedChapters(numbered, split)
  return wanted.length > 0 ? { chapters: wanted, keepsWhole: split.keepsWhole === true } : undefined
}

/** How much of the video the chapters are, from 0 to 1. */
export function shareOf({ chapters }: SplitPlan, durationSeconds: number | null): number {
  const seconds = chapters.reduce((sum, one) => sum + one.endSeconds - one.startSeconds, 0)
  return durationSeconds ? Math.min(1, seconds / durationSeconds) : 1
}

/** Many files get the same picture, and the site is asked for it once. */
function once<T>(ask: () => Promise<T>): () => Promise<T> {
  let answer: Promise<T> | undefined
  return () => (answer ??= ask())
}

/**
 * Makes the file of each chapter out of the finished video, which stays as it is. Answers with
 * nothing if one of them fails, so nobody gets half of the chapters without knowing it.
 */
export async function splitVideo(
  video: MergedVideo,
  { chapters }: SplitPlan,
  stopping: AbortSignal,
): Promise<Pieces | undefined> {
  const { request, workFolder, isStopped, onStart } = video
  const pieces: Piece[] = []
  const notes = new Set<SavedNote>()
  const { subtitles: wanted } = request
  // All of them were left out as sponsor parts.
  if (chapters.length === 0) return undefined
  const cover = request.cover && { ...request.cover, get: once(request.cover.get) }
  try {
    const subtitles =
      wanted &&
      (await fetchSubtitles(
        { ...request, workFolder, onStart },
        { ...wanted, embed: false, format: 'srt' },
      ))
    for (const [index, chapter] of chapters.entries()) {
      if (isStopped()) return undefined
      request.onSplitting?.(index / chapters.length)
      const folder = join(workFolder, `chapter-${chapter.number}`)
      await rm(folder, { recursive: true, force: true })
      await mkdir(folder, { recursive: true })
      const own = await cutChapter(video, chapter, folder)
      if (!own) throw new Error(`Chapter ${chapter.number} could not be cut out`)
      const named = { ...own, request: { ...own.request, cover } }
      const facts = await addFacts(named, named.merged)
      const rest = await addRest(named, stopping, subtitles)
      for (const note of [...facts, ...rest.notes]) notes.add(note)
      pieces.push({
        ...{ title: chapter.title, number: chapter.number },
        ...{ video: named, added: rest.added },
      })
    }
    return isStopped() ? undefined : { pieces, notes: [...notes], subtitles }
  } catch (error) {
    request.log?.write(`Split: ${errorText(error)}`)
    // The whole video is saved then, and needs the room.
    await Promise.all(
      chapters.map(({ number }) =>
        rm(join(workFolder, `chapter-${number}`), { recursive: true, force: true }),
      ),
    ).catch(() => undefined)
    return undefined
  }
}

/** Nothing if the file is not what it should be. */
async function cutChapter(
  video: MergedVideo,
  { title, number, startSeconds, endSeconds }: NumberedChapter,
  folder: string,
): Promise<MergedVideo | undefined> {
  const { durationSeconds } = video.request.video
  // Sites round the length of a video.
  const isLast = durationSeconds !== null && endSeconds >= durationSeconds
  const part = { start: startSeconds, end: isLast ? null : endSeconds }
  const cut = await cutOut(video, part, join(folder, `video${extname(video.merged)}`))
  if (!cut) return undefined
  const { fileDetails, sponsors } = cut.request
  const isMarked = sponsors?.how === 'mark' && sponsors.parts.length > 0
  const own = {
    ...cut,
    workFolder: folder,
    request: {
      ...cut.request,
      // Without marks, it is one chapter from its beginning to its end.
      chapters: isMarked ? cut.request.chapters : undefined,
      // All of this is one step for the user.
      onSubtitles: undefined,
      fileDetails: fileDetails && {
        ...fileDetails,
        ...{ title, album: fileDetails.album ?? fileDetails.title, track: Number(number) },
      },
    },
  }
  const problem = await checkMerged(own, false)
  if (problem) video.request.log?.write(`Chapter ${number}: ${JSON.stringify(problem)}`)
  return problem ? undefined : own
}

/** Moves all files into one folder. If one cannot be moved, none of them stays there. */
export async function saveSplit(
  { pieces, subtitles: all }: Pieces,
  whole: { video: MergedVideo; added: AddedSubtitles },
  keepsWhole: boolean,
): Promise<SavedFiles> {
  const { request, workFolder, parts } = whole.video
  const { subtitles: wanted, saveFolder } = request
  if (workBase(saveFolder) !== saveFolder) await deleteParts(parts)
  const room = longestSuffix(wanted?.tracks ?? [])
  const folder = await folderOfChapters(request)
  const files: SavedPiece[] = []
  const cuts: FileCuts = []
  const moved: string[] = []
  const saved = new Set<string>()
  let isInside = true
  const move = async ({ title, video, added, number }: Piece) => {
    const name = number
      ? nameOfChapter(request, { title, number }, folder, room)
      : (await placeOf(inFolder(request, folder), room)).name
    const one = await moveVideo(video, added, { folder, name })
    moved.push(one.file, ...one.beside.map(({ file }) => file))
    files.push({ title, file: one.file })
    cuts.push(cutsOf(video))
    one.tracks.forEach(({ id }) => saved.add(id))
    if (one.beside.length > 0) isInside = false
  }
  try {
    if (keepsWhole) await move({ title: 'Whole video', ...whole })
    for (const piece of pieces) await move(piece)
  } catch (error) {
    await Promise.all(moved.map((file) => deleteSaved(file).catch(() => undefined)))
    throw error
  }
  if (whole.video.extras?.length) {
    const { name } = await placeOf(inFolder(request, folder), room)
    files.push(...(await moveExtras(whole.video, { folder, name })))
  }
  await deleteWorkFolder(workFolder)
  return {
    file: files[0]!.file,
    files,
    cuts,
    ...(wanted && {
      subtitles: subtitleResult(
        wanted,
        wanted.tracks.filter(({ id }) => saved.has(id)),
        isInside && wanted.embed ? 'inside' : 'beside',
        { refused: all?.refused },
      ),
    }),
  }
}

/** The whole video goes beside its chapters, and into no further folder. */
const inFolder = (request: MergedVideo['request'], folder: string): MergedVideo['request'] => ({
  ...request,
  saveFolder: folder,
  place: undefined,
  naming: request.naming && { ...request.naming, siteFolders: false, channelFolders: false },
})
