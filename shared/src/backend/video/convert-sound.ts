import type { MergedVideo } from './finish-video'
import { remakeFile } from './remake-file'

/** Makes an MP3 of the finished sound, because the user asked for one. */
export function convertToMp3(video: MergedVideo, kbps: number): Promise<string | undefined> {
  const { onConverting, video: details } = video.request
  onConverting?.(0)
  return remakeFile(video, {
    name: 'converted.mp3',
    args: [
      ...['-nostats', '-progress', 'pipe:1'],
      ...['-map', '0:a:0', '-c:a', 'libmp3lame', '-b:a', `${kbps}k`],
    ],
    onLine: (line, source) => {
      const done = source === 'stdout' && /^out_time_us=(\d+)$/.exec(line)?.[1]
      if (done && details.durationSeconds) {
        onConverting?.(Math.min(1, Number(done) / 1_000_000 / details.durationSeconds))
      }
    },
  })
}
