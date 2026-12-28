/**
 * Copies the video, the sound and the subtitles. It leaves out a cover, which is there when a download
 * was stopped late, and the list of chapters in an MP4, because FFmpeg writes a new one.
 */
export const COPY_ALL = ['-map', '0:V?', '-map', '0:a?', '-map', '0:s?', '-c', 'copy']

/**
 * For a part of a video. Otherwise some sounds begin at the place that FFmpeg jumps to, which is seconds
 * earlier, and the chapters keep the length of the whole. Grabmux writes those of the part later.
 */
export const OF_PART = ['-copypriorss:a', '0', '-map_chapters', '-1']

/**
 * Lets a player begin before it has read the whole file. A usual WAV has room for about six hours, and
 * this makes one for more.
 */
export const argsForEnding = (ending: string): string[] => {
  if (ending === '.wav') return ['-rf64', 'auto']
  return /^\.(mp4|m4a|mov)$/.test(ending) ? ['-movflags', '+faststart'] : []
}

/** How many seconds of its new file FFmpeg has written, if this line says so. */
export function secondsDone(line: string): number | undefined {
  const [, microseconds] = /^out_time_us=(\d+)$/.exec(line) ?? []
  return microseconds === undefined ? undefined : Number(microseconds) / 1_000_000
}
