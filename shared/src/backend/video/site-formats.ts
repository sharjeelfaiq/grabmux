import type { Site } from '@shared/facts/sites/sites'
import type { VideoFormat } from './details-schema'

const SOUND_ONLY = /^(m4a|mp3|aac|opus|ogg|weba|wav|aiff|flac)$/

/** yt-dlp names no codec when the site does not say it, and 'none' when there is none. */
export const hasVideo = ({ vcodec, ext }: VideoFormat): boolean =>
  vcodec ? vcodec !== 'none' : ext !== 'mhtml' && !SOUND_ONLY.test(ext)
export const hasAudio = ({ acodec, ext }: VideoFormat): boolean =>
  acodec ? acodec !== 'none' : ext !== 'mhtml'

const named = (format: VideoFormat): VideoFormat => ({
  ...format,
  vcodec: format.vcodec ?? 'none',
  acodec: format.acodec ?? 'none',
})

/**
 * Leaves out what must never be chosen. What stays is also all that yt-dlp gets for the download, so
 * it cannot choose anything else.
 */
export function usableFormats(site: Site, formats: VideoFormat[]): VideoFormat[] {
  const isMedia = (format: VideoFormat) => hasVideo(format) || hasAudio(format)
  // YouTube names every codec that matters.
  if (site === 'youtube') return formats.map(named).filter(isMedia)
  const media = formats.filter(isMedia)
  if (site !== 'tiktok') return media
  // No player can open this form of TikTok's own.
  const playable = media.filter(({ vcodec }) => vcodec !== 'bytevc2')
  // The sound that TikTok lists beside a video is the music, without the voices of the video.
  const whole = playable.filter((format) => hasVideo(format) && hasAudio(format))
  return whole.length > 0 ? whole : playable
}
