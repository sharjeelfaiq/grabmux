import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { makeMedia } from './local-video'

/** How long the video of every made-up site is. */
export const SECONDS = 12

const picture = (source: string) => ['-f', 'lavfi', '-i', `${source}=size=320x180:rate=10`]
const tone = (pitch: number) => ['-f', 'lavfi', '-i', `sine=frequency=${pitch}`]
const LENGTH = ['-t', `${SECONDS}`]
/** A whole picture at the start of every piece. */
const H264 = ['-c:v', 'libopenh264', '-g', '20', '-pix_fmt', 'yuv420p']
const VP9 = ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-g', '20']
const BY_KEYS = ['-hls_time', '2', '-hls_playlist_type', 'vod', '-hls_list_size', '0']

/** Every kind of file that the sites send, with the same twelve seconds in it. */
export function makeStandInMedia(folder: string, source = 'testsrc', pitch = 440): void {
  mkdirSync(folder, { recursive: true })
  const make = (name: string, args: string[]) => makeMedia(join(folder, name), [...args, ...LENGTH])
  make('picture.mp4', [...picture(source), ...H264])
  make('picture.webm', [...picture(source), ...VP9])
  const sounds: Record<string, string[]> = {
    'sound.m4a': ['-c:a', 'aac'],
    'sound.mp3': ['-c:a', 'libmp3lame'],
    'sound.webm': ['-c:a', 'libopus'],
    'sound.ogg': ['-c:a', 'libvorbis'],
    'sound.flac': ['-c:a', 'flac'],
    'sound.wav': [],
    'sound.aiff': [],
  }
  for (const [name, args] of Object.entries(sounds)) make(name, [...tone(pitch), ...args])
  // Like the files of most sites: the list of what is in it comes first.
  const both = ['-i', join(folder, 'picture.mp4'), '-i', join(folder, 'sound.m4a')]
  make('both.mp4', [...both, '-c', 'copy', '-movflags', '+faststart'])
  const inPieces = (kind: string, map: string[]) =>
    make(`${kind}.m3u8`, [
      ...['-i', join(folder, 'both.mp4'), ...map, '-c', 'copy', ...BY_KEYS],
      ...['-hls_segment_filename', join(folder, `${kind}%d.ts`)],
    ])
  inPieces('pieces-both', [])
  inPieces('pieces-picture', ['-map', '0:v'])
  inPieces('pieces-sound', ['-map', '0:a'])
  // FFmpeg writes the names of the pieces as they are on the drive.
  for (const kind of ['both', 'picture', 'sound']) {
    const file = join(folder, `pieces-${kind}.m3u8`)
    writeFileSync(file, readFileSync(file, 'utf8').replace(/^.*[\\/](?=pieces-)/gm, ''))
  }
}
