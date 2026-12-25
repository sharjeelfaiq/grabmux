import { rename } from 'node:fs/promises'
import { extname } from 'node:path'
import { linkTo } from '@shared/video-link'
import { errorText } from '../error-text'
import type { MergedVideo } from './finish-video'
import type { VideoDetails } from './parse-details'
import { remakeFile } from './remake-file'

/** What players show about a file. Nothing else that a site tells about a video is written. */
export interface FileDetails {
  title: string
  channel: string | null
  /** Like 2026-12-25. */
  publishedOn: string | null
  link: string
}

export const fileDetailsOf = ({ id, title, channel, publishedOn }: VideoDetails): FileDetails => ({
  title,
  channel,
  publishedOn,
  // Made from the name of the video, so it holds nothing about who asked for it.
  link: linkTo(id),
})

/**
 * Writes them into the finished file, which keeps its name. The picture and the sound are only copied.
 * Answers with false if the file had to stay as it was.
 */
export async function writeDetails(
  video: MergedVideo,
  { title, channel, publishedOn, link }: FileDetails,
): Promise<boolean> {
  const ending = extname(video.merged)
  const tags = {
    ...{ title, artist: channel, date: publishedOn, comment: link },
    // Windows shows the channel and the date of these two only under other names.
    ...(/^\.(mkv|webm)$/.test(ending) && { publisher: channel, date_released: publishedOn }),
  }
  const file = await remakeFile(video, {
    name: `with-details${ending}`,
    args: [
      ...['-map', '0', '-c', 'copy'],
      // An empty one deletes what the site may have written there.
      ...Object.entries(tags).flatMap(([name, text]) => ['-metadata', `${name}=${text ?? ''}`]),
      ...(/^\.(mp4|m4a)$/.test(ending) ? ['-movflags', '+faststart'] : []),
    ],
  })
  if (!file) return false
  try {
    await rename(file, video.merged)
    return true
  } catch (error) {
    video.request.log?.write(`Details: ${errorText(error)}`)
    return false
  }
}
