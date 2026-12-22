import { nearestResolution, type QualityChoice } from '@shared/quality'

export interface DownloadSettings {
  /** yt-dlp options that pick the streams and the file type. */
  args: string[]
  /** File type of the finished file, or null to keep the original one. */
  container: 'mkv' | 'mp4' | null
  expects: { video: boolean; audio: boolean }
  /** Set when the file will differ from what the user asked for. */
  message?: string
}

const BEST = ['-f', 'bv*+ba/b']
// Merging and remuxing copy the streams. Nothing is re-encoded.
const AS_MKV = ['--merge-output-format', 'mkv', '--remux-video', 'mkv']

/** Turns a quality choice into yt-dlp options. */
export function downloadSettings(
  choice: QualityChoice,
  availableResolutions: readonly number[],
): DownloadSettings {
  const video = { video: true, audio: true }
  switch (choice.kind) {
    case 'best':
      return { args: [...BEST, ...AS_MKV], container: 'mkv', expects: video }
    case 'resolution': {
      const wanted = choice.resolution
      const used = nearestResolution(wanted, availableResolutions) ?? wanted
      return {
        args: [...BEST, '-S', `res:${used}`, ...AS_MKV],
        container: 'mkv',
        expects: video,
        ...(used !== wanted && {
          message: `This video has no ${wanted}p version. Grabmux will save it at ${used}p.`,
        }),
      }
    }
    case 'compatible':
      return { args: ['-t', 'mp4'], container: 'mp4', expects: video }
    case 'audio':
      return { args: ['-f', 'ba'], container: null, expects: { video: false, audio: true } }
  }
}
