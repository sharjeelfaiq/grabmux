import { WEBSITE } from '@shared/app-info'

/**
 * Vimeo's own pages ask every guest of yt-dlp for a sign-in, but its player for other pages does not.
 * That one wants to know on which page it is, and Grabmux names its own. Where the owner of a video has
 * chosen the pages that may show it, Vimeo then refuses, and that stays so.
 */
export function playerOf(link: string): { link: string; args: string[] } {
  const [, id = '', key] = /vimeo\.com\/(\d+)(?:\/(\w+))?$/.exec(link) ?? []
  const player = `https://player.vimeo.com/video/${id}${key ? `?h=${key}` : ''}`
  return { link: player, args: ['--referer', `${WEBSITE}/`] }
}

interface Format {
  format_id?: string
  url?: string
  ext?: string
  vcodec?: string | null
  acodec?: string | null
  tbr?: number | null
  has_drm?: boolean | string | null
}
interface VimeoJson {
  id?: string
  webpage_url?: string
  formats?: Format[]
}

/** yt-dlp finds out only while downloading that such a stream is protected. */
const PROTECTED = /\/drm\//
/** In kilobits. Vimeo names no size for the sound (measured with six videos on 2026-12-25). */
const SOUND = { low: 128, high: 192 }

const soundOf = ({ format_id: id = '' }: Format): number | undefined => {
  const [, level] = /-audio-(low|high)\b/.exec(id) ?? []
  return level ? SOUND[level as keyof typeof SOUND] : undefined
}

/**
 * Vimeo names one number for a picture and its sound together, AAC for all sound, and nothing at all
 * for its whole files. So each stream gets its own part of that number, and the whole files stay out
 * when the same picture is there with more facts.
 */
export function withVimeoFacts(value: unknown): unknown {
  const video = value as VimeoJson | null
  if (!video?.formats || !/^\d+$/.test(video.id ?? '')) return value
  const key = /[?&]h=(\w+)/.exec(video.webpage_url ?? '')?.[1]
  const streams = video.formats.filter(({ format_id }) => !format_id?.startsWith('http-'))
  const sound = Math.max(0, ...streams.map((format) => soundOf(format) ?? 0))
  const formats = (streams.length > 0 ? streams : video.formats).map((format) => {
    const ofSound = soundOf(format)
    const isProtected = format.has_drm || PROTECTED.test(format.url ?? '')
    const facts = ofSound
      ? { ext: 'm4a', vcodec: 'none', acodec: 'mp4a.40.2', tbr: ofSound }
      : format.tbr && format.acodec === 'none' && { tbr: Math.max(1, format.tbr - sound) }
    return { ...format, ...facts, ...(isProtected && { has_drm: true }) }
  })
  return { ...video, id: key ? `${video.id}-${key}` : video.id, formats }
}
