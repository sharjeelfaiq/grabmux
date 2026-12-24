import {
  missingResolutionMessage,
  nearestResolution,
  type Container,
  type QualityChoice,
} from '@shared/quality'

export interface DownloadSettings {
  /** yt-dlp options that pick the streams and the file type. */
  args: string[]
  /** File type of the finished file, or null to keep the original one. */
  container: Container | null
  expects: { video: boolean; audio: boolean }
  /** Set when the file will differ from what the user asked for. */
  message?: string
}

const BEST = ['-f', 'bv*+ba/b']
// Merging and remuxing copy the streams. Nothing is re-encoded.
const saveAs = (container: Container) => [
  ...['--merge-output-format', container],
  ...['--remux-video', container],
]

/** Turns a quality choice into yt-dlp options. */
export function downloadSettings(
  choice: QualityChoice,
  availableResolutions: readonly number[],
): DownloadSettings {
  const video = { video: true, audio: true }
  switch (choice.kind) {
    case 'best': {
      const { container = 'mkv' } = choice
      return { args: [...BEST, ...saveAs(container)], container, expects: video }
    }
    case 'resolution': {
      const { container = 'mkv' } = choice
      const wanted = choice.resolution
      const used = nearestResolution(wanted, availableResolutions) ?? wanted
      return {
        args: [...BEST, '-S', `res:${used}`, ...saveAs(container)],
        container,
        expects: video,
        ...(used !== wanted && {
          message: missingResolutionMessage(wanted, used),
        }),
      }
    }
    case 'compatible':
      return { args: ['-t', 'mp4'], container: 'mp4', expects: video }
    case 'audio': {
      // Another stream is chosen for M4A, so nothing has to be converted.
      const streams = choice.format ? 'ba[ext=m4a][acodec^=mp4a]' : 'ba'
      return { args: ['-f', streams], container: null, expects: { video: false, audio: true } }
    }
  }
}
