import { dirname } from 'node:path'
import { JS_RUNTIME } from '@platform/system'
import { isAnywhere } from '@shared/facts/sites/sites'
import { FORMAT_ARGS } from './file-formats'
import type { KeptPlayers } from '@shared/backend/engines/additions/keep-player'
import { ONLY_PUBLIC_ARGS } from '@shared/backend/engines/additions/only-public'
import type { Programs } from './programs'

/** What yt-dlp said about a video, in the job's folder. */
export const INFO_FILE = 'info.json'

/** The program, and the way it goes to the internet. */
export const ytDlp = ({ ytDlp: { path, connection } }: Programs) => ({
  file: path,
  ...(connection && { env: connection.env }),
})

/**
 * Options for every yt-dlp run, so nothing on the PC changes how it behaves. A video that can be anywhere
 * is only read and fetched under the eyes of additions/only-public.ts.
 */
export function commonArgs(programs: Programs, videoId: string, kept?: KeptPlayers): string[] {
  const isGuarded = isAnywhere(videoId)
  const keep = isGuarded ? programs.ytDlp.keep : kept
  return [
    ...(programs.ytDlp.leadingArgs ?? []),
    '--ignore-config',
    ...(programs.ytDlp.connection?.args ?? []),
    '--no-plugin-dirs',
    // The usual cache is shared with every other yt-dlp on the PC. Of the plugins, only Grabmux's own
    // file is used, and never without the cache that belongs to it.
    ...(keep ? ['--plugin-dirs', keep.plugins, '--cache-dir', keep.cache] : ['--no-cache-dir']),
    ...(isGuarded ? ONLY_PUBLIC_ARGS : []),
    // Otherwise it tells some sites a made-up address from a country where they show the video.
    '--xff',
    'never',
    '--no-playlist',
    '--no-js-runtimes',
    '--js-runtimes',
    `${JS_RUNTIME}:${programs.js.path}`,
    '--ffmpeg-location',
    dirname(programs.ffmpeg.path),
    ...FORMAT_ARGS,
    '--encoding',
    'utf-8',
    '--color',
    'never',
    '--verbose',
  ]
}

/** Technical details belong in the log, not in the text used to explain errors. */
export function isMessage(line: string): boolean {
  return !/^(\[debug\]|\s+(File |original url))/.test(line)
}
