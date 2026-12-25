/**
 * Copies the video, the sound and the subtitles. It leaves out a cover, which is there when a download
 * was stopped late, and the list of chapters in an MP4, because FFmpeg writes a new one.
 */
export const COPY_ALL = ['-map', '0:V?', '-map', '0:a?', '-map', '0:s?', '-c', 'copy']

/** Lets a player begin before it has read the whole file. */
export const startFast = (ending: string): string[] =>
  /^\.(mp4|m4a|mov)$/.test(ending) ? ['-movflags', '+faststart'] : []
