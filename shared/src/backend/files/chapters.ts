import { z } from 'zod'

export interface Chapter {
  title: string
  startSeconds: number
  endSeconds: number
}

/** As yt-dlp writes them. A video with strange ones is saved without them. */
export const chaptersSchema = z
  .array(
    z.object({
      title: z.string().nullish(),
      start_time: z.number().min(0),
      end_time: z.number().nullish(),
    }),
  )
  .nullish()
  .catch(null)

export function chaptersOf(
  found: z.infer<typeof chaptersSchema>,
  durationSeconds: number | null | undefined,
): Chapter[] {
  const end = durationSeconds ?? Infinity
  return (found ?? []).flatMap(({ title, start_time, end_time }, index, all) => {
    // A chapter after the end would make the file longer than the video.
    const endSeconds = Math.min(end_time ?? all[index + 1]?.start_time ?? end, end)
    if (endSeconds === Infinity || endSeconds <= start_time) return []
    return [
      { title: title?.trim() || `Chapter ${index + 1}`, startSeconds: start_time, endSeconds },
    ]
  })
}

/** The text file from which FFmpeg reads chapters. */
export const chaptersFile = (chapters: readonly Chapter[]): string =>
  [
    ';FFMETADATA1',
    ...chapters.flatMap(({ title, startSeconds, endSeconds }) => [
      '[CHAPTER]',
      'TIMEBASE=1/1000',
      `START=${Math.round(startSeconds * 1000)}`,
      `END=${Math.round(endSeconds * 1000)}`,
      `title=${title.replace(/\s+/g, ' ').replace(/[=;#\\]/g, '\\$&')}`,
    ]),
    '',
  ].join('\n')
