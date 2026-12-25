import type { MergedVideo } from './finish-video'
import { remakeFile } from './remake-file'

/** Makes an MP3 of the finished sound, because the user asked for one. */
export function convertToMp3(video: MergedVideo, kbps: number): Promise<string | undefined> {
  const { onConverting } = video.request
  onConverting?.(0)
  return remakeFile(video, {
    name: 'converted.mp3',
    args: ['-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`],
    onDone: onConverting,
  })
}
