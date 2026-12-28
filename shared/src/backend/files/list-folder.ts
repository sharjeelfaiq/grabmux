import { folderInside } from '@platform/saving'
import { nameRoom } from '@platform/system'
import { foldersFor, nameOf, USUAL_NAMING } from '@shared/facts/files/naming'
import { partInName } from '@shared/facts/parts/part'
import type { DownloadRequest } from '@shared/backend/downloads/download-video'
import { idForName, safeFileName, safeFolderName, shortName } from './file-name'
import { trackOf } from './song'

/** Where the file of a video from a list goes. */
export interface ListPlace {
  /** The name of the list, which is also the name of the folder. */
  list: string
  /** Written before the title, so that the files stay in the order of the list. */
  number: string | null
  /** Only for an album. The number is there even if the files have none in their names. */
  album?: { name: string; track: number | null }
  /** The collection for new videos of a list that the user keeps. */
  collection?: number
}

/** A long name of a channel must leave room for the title, most of all in a deep folder. */
const roomForChannel = (folder: string) => Math.min(60, Math.floor(nameRoom(folder) / 4))

/** The folder and the name for a video, as the user wants them. Missing folders are made. */
export async function placeOf(
  request: DownloadRequest,
  /** For files with the same name and a longer ending. */
  extraRoom: number,
): Promise<{ folder: string; name: string }> {
  const { saveFolder, video, place, naming = USUAL_NAMING } = request
  let folder = saveFolder
  for (const name of foldersFor(video, naming, place?.list)) {
    folder = await folderInside(folder, safeFolderName(name, folder))
  }
  return { folder, name: nameIn(folder, request, extraRoom) }
}

type NameRequest = Pick<DownloadRequest, 'place' | 'part' | 'naming'> & {
  video: Pick<DownloadRequest['video'], 'id' | 'title' | 'channel' | 'publishedOn' | 'song'>
}

/** The name of the file in this folder, without its ending. */
export function nameIn(
  folder: string,
  { video, place, part, naming = USUAL_NAMING }: NameRequest,
  extraRoom = 0,
): string {
  const chapter = shortName(part?.title ?? '', roomForChannel(folder))
  const times = part && ` (${chapter ? `${chapter}, ` : ''}${partInName(part)})`
  const track = place?.album && naming.shortAlbumNames ? trackOf(video.song, place) : null
  if (track !== null) {
    const song = `${`${track}`.padStart(2, '0')} ${video.song?.title ?? video.title}`
    return safeFileName(song, video.id, folder, extraRoom, times ?? '')
  }
  const channel = shortName(video.channel ?? '', roomForChannel(folder))
  const title = nameOf({ ...video, channel }, naming.fileName)
  const id = idForName(video.id)
  const numbered = place?.number ? `${place.number} - ${title}` : title
  const ending = `${times ?? ''}${naming.idInName ? ` [${id}]` : ''}`
  return safeFileName(numbered, id, folder, extraRoom, ending)
}

/** The folder for the files of a video that is split. It stands where its one file would be. */
export async function folderOfChapters(request: DownloadRequest): Promise<string> {
  const { folder, name } = await placeOf(request, 0)
  return folderInside(folder, safeFolderName(name, folder))
}

/** The number keeps the order, and tells chapters with the same title apart. */
export const nameOfChapter = (
  { video }: DownloadRequest,
  { title, number }: { title: string; number: string },
  folder: string,
  extraRoom: number,
): string => safeFileName(`${number} - ${title}`, `${number} - ${video.id}`, folder, extraRoom, '')

/** In the middle of the day, so that no time zone makes another day of it. Undefined for today. */
export function dateOf({ naming, video }: Pick<DownloadRequest, 'naming' | 'video'>) {
  const [year, month, day] = video.publishedOn?.split('-').map(Number) ?? []
  if (naming?.fileDate !== 'published' || !year || !month) return undefined
  return new Date(year, month - 1, day, 12)
}
