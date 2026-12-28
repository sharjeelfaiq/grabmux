import { rename, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { threeLetterCode } from '@shared/facts/text/language-codes'
import type { Song } from '@shared/facts/files/song'
import { soundName, type SoundTrack } from '@shared/facts/video/sound-languages'
import { linkTo } from '@shared/facts/sites/video-link'
import { openFile } from '@shared/backend/engines/file-formats'
import { errorText } from '@shared/backend/common/error-text'
import { chaptersFile, type Chapter } from './chapters'
import { COPY_ALL, argsForEnding } from '@shared/backend/downloads/ffmpeg-args'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import type { ListPlace } from './list-folder'
import type { VideoDetails } from '@shared/backend/video/parse-details'
import { remakeFile } from '@shared/backend/downloads/remake-file'
import { trackOf } from './song'

/** What players show about a file. Nothing else that a site tells about a video is written. */
export interface FileDetails {
  title: string
  channel: string | null
  /** Like 2026-12-25. */
  publishedOn: string | null
  link: string
  /** Where it is from, like the video that this is a chapter of, and its number there. */
  album?: string
  track?: number
}

/** The same video, called as the user wants. For a sound, its song too. */
export const titled = (details: VideoDetails, title: string): VideoDetails => ({
  ...details,
  title,
  ...(details.song && { song: { ...details.song, title } }),
})

export const fileDetailsOf = ({ id, title, channel, publishedOn }: VideoDetails): FileDetails => ({
  title,
  channel,
  publishedOn,
  // Made from the name of the video, so it holds nothing about who asked for it.
  link: linkTo(id),
})

/** The same for a sound file. What the user has corrected comes first. */
export function songDetailsOf(
  details: VideoDetails,
  corrected: Song | undefined,
  place: ListPlace | undefined,
): FileDetails {
  const usual = fileDetailsOf(details)
  const { song } = details
  if (!song) return usual
  const { title, artist, album } = corrected ?? {
    ...song,
    album: song.album || (place?.album?.name ?? ''),
  }
  const track = trackOf(song, place)
  return {
    ...usual,
    ...{ title, channel: artist || null },
    publishedOn: song.releasedOn ?? usual.publishedOn,
    ...(album && { album }),
    ...(track !== null && { track }),
  }
}

/**
 * Writes them and the chapters into the finished file, which keeps its name. The picture and the sound are only copied.
 * Answers with false if the file had to stay as it was.
 */
export async function writeDetails(
  video: MergedVideo,
  details: FileDetails | undefined,
  chapters: readonly Chapter[] = [],
  sounds: readonly SoundTrack[] = [],
): Promise<boolean> {
  const ending = extname(video.merged)
  try {
    const list = join(video.workFolder, 'chapters.txt')
    if (chapters.length > 0) await writeFile(list, chaptersFile(chapters))
    const file = await remakeFile(video, {
      name: `with-details${ending}`,
      args: [
        ...(chapters.length > 0
          ? ['-f', 'ffmetadata', ...openFile(list), '-map_chapters', '1']
          : []),
        ...COPY_ALL,
        ...(details ? tagArgs(details, ending) : []),
        ...languageArgs(sounds, ending),
        ...argsForEnding(ending),
      ],
    })
    if (file) await rename(file, video.merged)
    return file !== undefined
  } catch (error) {
    video.request.log?.write(`Details: ${errorText(error)}`)
    return false
  }
}

/** With these, players name the languages and start with the first one. */
function languageArgs(sounds: readonly SoundTrack[], ending: string): string[] {
  const [first] = sounds
  // An MP3 has one language, in a place for the whole file.
  if (first && ending === '.mp3') return ['-metadata', `language=${threeLetterCode(first.id)}`]
  return sounds.flatMap((track, index) => [
    ...[`-metadata:s:a:${index}`, `language=${threeLetterCode(track.id)}`],
    ...[`-metadata:s:a:${index}`, `title=${soundName(track)}`],
    ...[`-disposition:a:${index}`, index === 0 ? 'default' : '0'],
  ])
}

function tagArgs(details: FileDetails, ending: string): string[] {
  const { title, channel, publishedOn, link, album, track } = details
  const tags = {
    ...{ title, artist: channel, date: publishedOn, comment: link },
    ...(album !== undefined && { album }),
    ...(track !== undefined && { track }),
    // Windows shows the channel and the date of these two only under other names.
    ...(/^\.(mkv|webm)$/.test(ending) && { publisher: channel, date_released: publishedOn }),
  }
  // An empty one deletes what the site may have written there.
  return Object.entries(tags).flatMap(([name, text]) => ['-metadata', `${name}=${text ?? ''}`])
}
