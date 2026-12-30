import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ffmpeg, ffprobe, makeMedia, serveLocalVideo, type LocalVideo } from './local-video'

export const SECONDS = 60
const color = (name: string, seconds: number) =>
  `color=${name}:size=320x180:rate=25:duration=${seconds}`
/** Red until 0:10, green until 0:30, then blue. There is a full picture every two seconds. */
export const COLOURS = [
  ...['-f', 'lavfi', '-i'],
  `${color('red', 10)}[a];${color('lime', 20)}[b];${color('blue', 30)}[c];[a][b][c]concat=n=3`,
  ...['-g', '50', '-pix_fmt', 'yuv420p'],
]
export const TONE = ['-f', 'lavfi', '-i', `sine=frequency=440:duration=${SECONDS}`]

/** The video server with a video of a minute. Somebody says Hello in it, from 0:12 to 0:14. */
export async function serveMinute(
  folder: string,
  change: (info: Record<string, unknown>) => void = () => undefined,
): Promise<LocalVideo> {
  const local = await serveLocalVideo(folder, (info) => {
    const [{ url }] = info['formats'] as [{ url: string }]
    info['duration'] = SECONDS
    info['subtitles'] = { en: [{ ext: 'srt', url: `${new URL(url).origin}/en.srt` }] }
    change(info)
  })
  makeMedia(join(folder, 'h264.mp4'), [...COLOURS, '-c:v', 'libopenh264'])
  makeMedia(join(folder, 'vp9.webm'), [
    ...[...COLOURS, '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8'],
  ])
  makeMedia(join(folder, 'aac.m4a'), [...TONE, '-c:a', 'aac'])
  makeMedia(join(folder, 'opus.webm'), [...TONE, '-c:a', 'libopus'])
  writeFileSync(join(folder, 'en.srt'), '1\n00:00:12,000 --> 00:00:14,000\nHello\n')
  return local
}

/** What is in a saved file. */
export function look(file: string) {
  const show = ['-show_entries', 'stream=codec_name:format=duration:format_tags', '-show_chapters']
  const { streams, format, chapters } = JSON.parse(
    execFileSync(ffprobe, ['-v', 'error', ...show, '-of', 'json', file]).toString(),
  ) as {
    streams: { codec_name: string }[]
    format: { duration: string; tags?: Record<string, string> }
    chapters: { start_time: string; tags: { title: string } }[]
  }
  return {
    // An MP4 has a list of its chapters among them.
    codecs: streams.map(({ codec_name }) => codec_name).filter((name) => name !== 'bin_data'),
    seconds: Math.round(Number(format.duration)),
    tags: format.tags ?? {},
    chapters: chapters.map(
      ({ start_time, tags }) => `${Math.round(Number(start_time))} ${tags.title}`,
    ),
  }
}

/** The colour that a file shows at this second. */
export function colourAt(file: string, second: number): string {
  const [red = 0, green = 0, blue = 0] = execFileSync(ffmpeg, [
    ...['-v', 'error', '-i', file, '-ss', `${second}`, '-frames:v', '1'],
    ...['-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'],
  ])
  const most = Math.max(red, green, blue)
  return most === red ? 'red' : most === green ? 'green' : 'blue'
}
