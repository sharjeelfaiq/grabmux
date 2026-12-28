import {
  isVideoChoice,
  isWithoutStreams,
  nearestResolution,
  withAvailableSound,
  withContainer,
  type AvailableQuality,
  type Container,
  type QualityChoice,
} from '@shared/facts/video/quality'
import { versionFor } from '@shared/facts/video/choose-version'
import { bytesOfMade, madeSoundOf } from '@shared/facts/files/sound-format'
import { codecOf, versionSchema, type Version } from '@shared/facts/video/picture'
import { wantedSounds } from '@shared/facts/video/sound-languages'
import { inOneLanguage, listSounds } from './list-sounds'
import type { VideoDetails, VideoFormat } from './parse-details'
import { hasAudio, hasVideo } from './site-formats'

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
const AUDIO_CODECS = [/^(flac|alac)/, /^(wav|aiff|pcm)/, /^opus/, /^vorbis/, /^(mp4a|aac)/]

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

const FITS = {
  webm: { video: /^(vp0?[89]|av0?1)/, audio: /^(opus|vorbis)/ },
  mov: { video: /^(avc|h264|hev|hvc|h265)/, audio: /^(mp4a|aac)/ },
}

/** For a file that has to be small, but in the usual language. */
export function smallestSound({ formats, durationSeconds }: VideoDetails) {
  const sounds = formats.filter((format) => hasAudio(format) && !hasVideo(format))
  const usual = Math.max(...sounds.map((format) => format.language_preference ?? -1))
  return sounds
    .filter((format) => (format.language_preference ?? -1) === usual)
    .flatMap((format) => {
      const bytes = bytesOf(format, durationSeconds)
      return bytes === null ? [] : [{ id: format.format_id, bytes }]
    })
    .sort((a, b) => a.bytes - b.bytes)[0]
}

/** Every picture that can be told apart, best first. */
export function listVersions(details: VideoDetails): Version[] {
  const audioBytes = estimateAudioBytes(details)
  const small = smallestSound(details)
  const aac = bestAudio(details, 'm4a')?.estimatedBytes
  const sounds = details.formats.filter((format) => hasAudio(format) && !hasVideo(format))
  const fits = (format: VideoFormat) =>
    (['webm', 'mov'] as const).filter((type) => {
      const own = hasAudio(format) ? [format] : sounds
      const { video, audio } = FITS[type]
      return video.test(format.vcodec ?? '') && own.some(({ acodec }) => audio.test(acodec ?? ''))
    })
  const known = new Map<string, Version>()
  const formats = details.formats
    .filter((format) => hasVideo(format) && resolutionOf(format))
    .sort((a, b) => resolutionOf(b)! - resolutionOf(a)! || byVideoPreference(a, b))
  for (const format of formats) {
    const bytes = bytesOf(format, details.durationSeconds)
    const more = hasAudio(format) ? 0 : audioBytes
    const version = {
      id: format.format_id,
      resolution: resolutionOf(format)!,
      codec: codecOf(format.vcodec),
      fps: format.fps ?? null,
      isHdr: isHdr(format),
      estimatedBytes: bytes === null || more === null ? null : bytes + more,
      ...(bytes !== null && small && more && { leastBytes: bytes + small.bytes }),
      ...(bytes !== null && aac && more && { aacBytes: bytes + aac }),
      fits: fits(format),
    }
    // Sites offer the same picture in several ways, and yt-dlp takes the best one of them.
    const key = [version.resolution, version.codec, version.fps, version.isHdr].join()
    if (!known.has(key) && versionSchema.safeParse(version).success) known.set(key, version)
  }
  return [...known.values()]
}

const OWN_CODECS = { opus: /^opus/, aac: /^(mp4a|aac)/, flac: /^flac/ }
type Wanted = 'm4a' | keyof typeof OWN_CODECS | undefined
const isWanted = (format: VideoFormat, wanted: Wanted): boolean =>
  !wanted || (wanted === 'm4a' ? isM4a(format) : OWN_CODECS[wanted].test(format.acodec ?? ''))

/** The best audio-only stream, or null if the video has none of that format. */
export function bestAudio(
  details: VideoDetails,
  wanted?: Wanted,
): { estimatedBytes: number | null } | null {
  const sounds = details.formats.filter((format) => hasAudio(format) && !hasVideo(format))
  if (sounds.length === 0) return soundInside(details, wanted)
  const audio = sounds.filter((format) => isWanted(format, wanted)).sort(byAudioPreference)[0]
  return audio ? { estimatedBytes: bytesOf(audio, details.durationSeconds) } : null
}

/** Many sites have only whole files. The sound is taken out of one, without converting it. */
function soundInside(details: VideoDetails, wanted?: Wanted): { estimatedBytes: null } | null {
  const kind = wanted === 'm4a' ? 'aac' : wanted
  const has = details.formats.some((format) => hasAudio(format) && isWanted(format, kind))
  // How much of the file is sound is not known before.
  return has ? { estimatedBytes: null } : null
}

/** The languages of the sound, with the size of the best stream of each. */
export const soundsOf = ({ formats, durationSeconds }: VideoDetails) =>
  listSounds(formats, (all) => {
    const [best] = all.filter((format) => !hasVideo(format)).sort(byAudioPreference)
    return best ? bytesOf(best, durationSeconds) : null
  })

/** What a download has to know about the streams of a video. */
export const soundOf = ({ formats }: VideoDetails) => ({
  isInside: !formats.some((format) => hasAudio(format) && !hasVideo(format)),
  /** Without a named codec, the video may turn out to be silent. */
  isCertain: formats.some(({ acodec }) => acodec && acodec !== 'none'),
})

/** What a quality that was chosen before the video was read means for this video. */
export function usableQuality(
  choice: QualityChoice,
  details: VideoDetails,
  container: Container,
): QualityChoice {
  if (details.isPhoto) return { kind: 'photo' }
  if (choice.kind === 'photo') return usableQuality({ kind: 'best' }, details, container)
  const hasPicture = details.formats.some(hasVideo)
  if (choice.kind === 'audio' || !hasPicture) {
    const sound = { hasPicture, audio: bestAudio(details), audioM4a: bestAudio(details, 'm4a') }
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
  const made = madeSoundOf(choice)
  if (made) {
    // The original stays until the new one has been checked.
    const converted = bytesOfMade(made, details.durationSeconds)
    return bytes === null || converted === null ? null : bytes + converted
  }
  return bytes !== null && choice.kind !== 'audio' ? bytes * 2 : bytes
}

/** What has to be downloaded for it. */
export function estimateDownload(details: VideoDetails, choice: QualityChoice): number | null {
  if (isWithoutStreams(choice)) return null
  const { found } = wantedSounds(soundsOf(details), choice.sounds ?? [])
  const [first, ...others] = choice.kind === 'audio' ? found.slice(0, 1) : found
  if (!first) return estimateUsual(details, choice)
  const extra = others.reduce((sum, track) => sum + (track.estimatedBytes ?? 0), 0)
  const own = { ...details, formats: inOneLanguage(details.formats, first.id) }
  return [estimateUsual(own, choice, extra), ...others.map((track) => track.estimatedBytes)].reduce(
    (sum, bytes) => (sum === null || bytes === null ? null : sum + bytes),
  )
}

function estimateUsual(
  details: VideoDetails,
  choice: QualityChoice,
  extraBytes = 0,
): number | null {
  if (!isVideoChoice(choice)) {
    const wanted = 'format' in choice && choice.format === 'm4a' ? choice.format : undefined
    return bestAudio(details, wanted)?.estimatedBytes ?? null
  }
  const hasWish = choice.maxMb !== undefined || (choice.kind !== 'compatible' && choice.picture)
  if (hasWish) {
    return versionFor(listVersions(details), choice, extraBytes).version?.estimatedBytes ?? null
  }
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
