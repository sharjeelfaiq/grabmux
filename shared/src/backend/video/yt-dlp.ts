import { dirname } from 'node:path'
import { JS_RUNTIME } from '@platform/system'
import type { Programs } from '../engines/programs'

/** Options for every yt-dlp run, so nothing on the PC changes how it behaves. */
export function commonArgs(programs: Programs, cacheFolder?: string): string[] {
  return [
    ...(programs.ytDlp.leadingArgs ?? []),
    '--ignore-config',
    '--no-plugin-dirs',
    // The usual cache is shared with every other yt-dlp on the PC.
    ...(cacheFolder ? ['--cache-dir', cacheFolder] : ['--no-cache-dir']),
    '--no-playlist',
    '--no-js-runtimes',
    '--js-runtimes',
    `${JS_RUNTIME}:${programs.js.path}`,
    '--ffmpeg-location',
    dirname(programs.ffmpeg.path),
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
