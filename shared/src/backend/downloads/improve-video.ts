import type { SavedNote } from '@shared/api'
import { addCover, canHaveCover } from '@shared/backend/files/cover'
import { convertSound } from '@shared/backend/files/convert-sound'
import { cutExactly } from '@shared/backend/parts/cut-part'
import type { DownloadRequest } from './download-video'
import { writeDetails } from '@shared/backend/files/file-details'
import { addSubtitles, deleteParts, type AddedSubtitles, type MergedVideo } from './finish-video'
import { removeSponsors, withMarks } from '@shared/backend/parts/sponsor-parts'
import { makeExtras } from '@shared/backend/files/extra-files'
import type { FetchedSubtitles } from '@shared/backend/text/subtitles'

/** What a step made of the video, and what did not work. The file is good in any case. */
interface Improved {
  video: MergedVideo
  notes: SavedNote[]
}

/** Converts what the user wants to have converted. The request is the one for the whole video. */
export async function convert(video: MergedVideo, request: DownloadRequest): Promise<Improved> {
  const { settings, part } = request
  const { makes, lacksSound, lacksPicture } = settings
  const notes: SavedNote[] = []
  if (lacksPicture) notes.push('other-picture')
  if (lacksSound) notes.push('other-language')
  let finished = video
  if (part?.isExact && settings.expects.video) {
    const exact = await cutExactly(video, part, request)
    if (exact) finished = exact
    else notes.push('not-exact')
  }
  const { sponsors, chapters = [], video: facts } = finished.request
  if (sponsors?.note) notes.push(sponsors.note)
  if (sponsors?.parts.length && !video.isStopped()) {
    if (sponsors.how === 'mark') {
      const marked = withMarks(chapters, sponsors.parts, facts)
      finished = { ...finished, request: { ...finished.request, chapters: marked } }
    } else {
      // The copy needs room, and the separate streams have done their work.
      await deleteParts(finished.parts.filter((file) => file !== video.merged))
      const removed = await removeSponsors(finished)
      finished = removed.video
      if (!removed.isComplete) notes.push('sponsors-left')
    }
  }
  if (makes) {
    const { merged, parts } = finished
    const made = await convertSound(finished, makes)
    if (made && made !== merged) finished = { ...finished, merged: made, parts: [...parts, merged] }
    if (!made) notes.push('original-sound')
  }
  return { video: { ...finished, extras: await makeExtras(video) }, notes }
}

/** Writes into the file what it is about. The file with this name stays, to go on from it later. */
export async function addFacts(video: MergedVideo, kept: string): Promise<SavedNote[]> {
  const { fileDetails, chapters = [], cover, settings } = video.request
  const { sounds } = settings
  const hasFacts = fileDetails !== undefined || chapters.length > 0 || sounds !== undefined
  if (video.isStopped() || !(hasFacts || cover)) return []
  // Each copy needs room, and the separate streams have done their work.
  await deleteParts(video.parts.filter((file) => file !== kept))
  if (!hasFacts || (await writeDetails(video, fileDetails, chapters, sounds))) return []
  return [
    ...(fileDetails ? ['no-details' as const] : []),
    ...(chapters.length > 0 ? ['no-chapters' as const] : []),
  ]
}

/** Adds the subtitles and the cover. */
export async function addRest(
  video: MergedVideo,
  stopping: AbortSignal,
  /** Those of the whole video, if they were downloaded before. */
  subtitles?: FetchedSubtitles,
): Promise<{ added: AddedSubtitles; notes: SavedNote[] }> {
  const added = await addSubtitles(video, subtitles)
  const { request } = video
  const { cover } = request
  // Last, because in an MKV each further copy would make a second video of the cover.
  if (!cover || video.isStopped() || !canHaveCover(added.file)) return { added, notes: [] }
  const isEmbedded = added.file !== video.merged
  // Subtitles may end after the picture, so the length is not compared again.
  const details = isEmbedded ? { ...request.video, durationSeconds: null } : request.video
  const last = { ...video, merged: added.file, request: { ...request, video: details } }
  return { added, notes: (await addCover(last, cover, stopping)) ? [] : ['no-cover'] }
}
