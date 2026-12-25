import {
  nearestResolution,
  withAvailableSound,
  withContainer,
  type AvailableQuality,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import type { VideoDetails, VideoFormat } from './read-details'

const present = (codec: string | null | undefined) => (codec ?? 'none') !== 'none'
export const hasVideo = (format: VideoFormat) => present(format.vcodec)
const hasAudio = (format: VideoFormat) => present(format.acodec)

function resolutionOf(format: VideoFormat): number | undefined {
  const { width, height } = format
  if (!height) return undefined
  return width ? Math.min(width, height) : height
}

export function bytesOf(format: VideoFormat, seconds: number | null): number | null {
  if (format.filesize) return format.filesize
  if (format.filesize_approx) return format.filesize_approx
  return format.tbr && seconds ? Math.round((format.tbr * 1000 * seconds) / 8) : null
}

// yt-dlp prefers these codecs in this order when everything before them is equal.
const VIDEO_CODECS = [/^av0?1/, /^vp0?9\.0?2/, /^vp0?9/, /^(hev|hvc|h265)/, /^(avc|h264)/]
const AUDIO_CODECS = [/^opus/, /^vorbis/, /^(mp4a|aac)/]

function codecRank(codec: string | null | undefined, order: RegExp[]): number {
  const index = order.findIndex((pattern) => pattern.test(codec ?? ''))
  return index === -1 ? order.length : index
}

/** Orders formats the way yt-dlp picks them, best first. */
const byVideoPreference = (a: VideoFormat, b: VideoFormat) =>
  (b.fps ?? 0) - (a.fps ?? 0) ||
  Number(isHdr(b)) - Number(isHdr(a)) ||
  codecRank(a.vcodec, VIDEO_CODECS) - codecRank(b.vcodec, VIDEO_CODECS) ||
  (b.tbr ?? 0) - (a.tbr ?? 0)

const byAudioPreference = (a: VideoFormat, b: VideoFormat) =>
  (b.language_preference ?? -1) - (a.language_preference ?? -1) ||
  (b.audio_channels ?? 2) - (a.audio_channels ?? 2) ||
  codecRank(a.acodec, AUDIO_CODECS) - codecRank(b.acodec, AUDIO_CODECS) ||
  (b.tbr ?? 0) - (a.tbr ?? 0)

/** The same streams that yt-dlp picks from for M4A, see download-settings.ts. */
const isM4a = (format: VideoFormat) =>
  format.ext === 'm4a' && (format.acodec ?? '').startsWith('mp4a')

const isHdr = (format: VideoFormat) => (format.dynamic_range ?? 'SDR') !== 'SDR'

/** Lists the resolutions the video really has, highest first. */
export function listQualities(details: VideoDetails): AvailableQuality[] {
  const byResolution = new Map<number, VideoFormat[]>()
  for (const format of details.formats.filter(hasVideo)) {
    const resolution = resolutionOf(format)
    if (!resolution) continue
    byResolution.set(resolution, [...(byResolution.get(resolution) ?? []), format])
  }
  const audioBytes = estimateAudioBytes(details)

  return [...byResolution]
    .sort(([a], [b]) => b - a)
    .map(([resolution, formats]) => {
      const video = formats.sort(byVideoPreference)[0]
      const videoBytes = video ? bytesOf(video, details.durationSeconds) : null
      const extraBytes = video && hasAudio(video) ? 0 : audioBytes
      return {
        resolution,
        label: `${resolution}p`,
        estimatedBytes: videoBytes === null || extraBytes === null ? null : videoBytes + extraBytes,
      }
    })
}

/** The best audio-only stream, or null if the video has none of that format. */
export function bestAudio(
  details: VideoDetails,
  wanted?: 'm4a',
): { estimatedBytes: number | null } | null {
  const audio = details.formats
    .filter((format) => hasAudio(format) && !hasVideo(format) && (!wanted || isM4a(format)))
    .sort(byAudioPreference)[0]
  return audio ? { estimatedBytes: bytesOf(audio, details.durationSeconds) } : null
}

/** What a quality that was chosen before the video was read means for this video. */
export function usableQuality(
  choice: QualityChoice,
  details: VideoDetails,
  container: Container,
): QualityChoice {
  if (choice.kind === 'audio') {
    const sound = { audio: bestAudio(details), audioM4a: bestAudio(details, 'm4a') }
    return withContainer(withAvailableSound(choice, sound), container)
  }
  if (choice.kind !== 'resolution') return choice
  const available = listQualities(details).map(({ resolution }) => resolution)
  return {
    ...choice,
    resolution: nearestResolution(choice.resolution, available) ?? choice.resolution,
  }
}

/** Estimated size of the best audio-only stream, or null if unknown. */
export const estimateAudioBytes = (details: VideoDetails) =>
  bestAudio(details)?.estimatedBytes ?? null

/**
 * Free space a download needs, or null if unknown. The streams stay on the drive
 * until the merged file has been checked, so a video needs its size twice.
 */
export function estimateSpaceNeeded(details: VideoDetails, choice: QualityChoice): number | null {
  const bytes = estimateDownload(details, choice)
  return bytes !== null && choice.kind !== 'audio' ? bytes * 2 : bytes
}

/** What has to be downloaded for it. */
export function estimateDownload(details: VideoDetails, choice: QualityChoice): number | null {
  if (choice.kind === 'audio') return bestAudio(details, choice.format)?.estimatedBytes ?? null
  const qualities = choice.kind === 'compatible' ? listCompatible(details) : listQualities(details)
  const resolution =
    choice.kind === 'resolution'
      ? nearestResolution(
          choice.resolution,
          qualities.map((quality) => quality.resolution),
        )
      : qualities[0]?.resolution
  return qualities.find((quality) => quality.resolution === resolution)?.estimatedBytes ?? null
}

/** The resolutions of the widely supported formats, highest first. */
export const listCompatible = (details: VideoDetails) => listQualities(onlyCompatible(details))

/** Leaves out the formats that yt-dlp skips when H.264 and AAC are offered. */
function onlyCompatible(details: VideoDetails): VideoDetails {
  const keep = (formats: VideoFormat[], wanted: (format: VideoFormat) => boolean) =>
    formats.some(wanted) ? formats.filter(wanted) : formats
  const video = details.formats.filter(hasVideo)
  const audio = details.formats.filter((format) => !hasVideo(format))
  return {
    ...details,
    formats: [
      ...keep(video, (format) => /^(avc|h264)/.test(format.vcodec ?? '')),
      ...keep(audio, (format) => /^(mp4a|aac)/.test(format.acodec ?? '')),
    ],
  }
}
