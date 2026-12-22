import { dirname } from 'node:path'
import type { Programs } from '../engines/store'

/** Options for every yt-dlp run, so nothing on the PC changes how it behaves. */
export function commonArgs(programs: Programs): string[] {
  return [
    ...(programs.ytDlp.leadingArgs ?? []),
    '--ignore-config',
    '--no-plugin-dirs',
    '--no-playlist',
    '--no-js-runtimes',
    '--js-runtimes',
    `deno:${programs.deno.path}`,
    '--ffmpeg-location',
    dirname(programs.ffmpeg.path),
    '--encoding',
    'utf-8',
    '--color',
    'never',
  ]
}
