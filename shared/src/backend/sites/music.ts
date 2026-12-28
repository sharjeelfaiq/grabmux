import { readListLink } from '@shared/facts/lists/list-link'
import { idOnSite } from '@shared/facts/sites/sites'
import { checkVideoLink } from '@shared/facts/sites/video-link'

interface Format {
  format_id?: string
  ext?: string
  acodec?: string | null
  abr?: number | null
  tbr?: number | null
  preference?: number | null
}
interface TrackJson {
  _type?: string
  extractor_key?: string
  webpage_url?: string
  title?: string
  track?: string | null
  uploader?: string | null
  artist?: string | null
  artists?: string[] | null
  formats?: Format[] | null
  thumbnail?: string | null
}

const isPreview = ({ format_id }: Format) => /_preview$/.test(format_id ?? '')

/** What a track is when it cannot be saved as a whole. */
export function problemOfTrack(value: unknown): 'preview' | undefined {
  const { formats, extractor_key: key } = (value ?? {}) as TrackJson
  const isShort = key === 'Soundcloud' && formats?.length && formats.every(isPreview)
  return isShort ? 'preview' : undefined
}

/** Where a short link led, if that is a set or a person. */
export function listBehind(value: unknown): string | undefined {
  const { _type: type, webpage_url: link } = (value ?? {}) as TrackJson
  return type === 'playlist' ? readListLink(link ?? '')?.url : undefined
}

/** Bandcamp has the same sound in many files. FLAC has all of it, and MP4 files with AAC play everywhere. */
function ofBandcamp(formats: Format[]): Format[] {
  const isAac = ({ ext, acodec }: Format) => ext === 'm4a' && acodec === 'aac'
  const named = formats.map((format) =>
    isAac(format) ? { ...format, acodec: 'mp4a.40.2' } : format,
  )
  const isRepeated = ({ ext, acodec }: Format) =>
    /^(wav|aiff)$/.test(ext ?? '') || acodec === 'alac'
  return named.some(({ ext }) => ext === 'flac') ? named.filter((one) => !isRepeated(one)) : named
}

/** The same file in three ways. The first one is whole, and only the others tell what is in it. */
function ofMixcloud(formats: Format[]): Format[] {
  const file = formats.find(({ format_id }) => format_id === 'http')
  const { abr, tbr, acodec } =
    formats.find((format) => format.acodec && format.acodec !== 'none') ?? {}
  if (file)
    return [
      {
        ...file,
        abr,
        tbr: tbr ?? abr,
        acodec: file.ext === 'm4a' ? (acodec ?? 'mp4a.40.2') : null,
      },
    ]
  return formats.map((format) => (format.ext === 'mp4' ? { ...format, ext: 'm4a' } : format))
}

/** The best one, because yt-dlp and Grabmux do not agree on which that is. */
function ofSoundCloud(formats: Format[]): Format[] {
  const whole = formats.filter((format) => !isPreview(format))
  const original = whole.filter(({ format_id }) => format_id === 'download')
  if (original.length > 0) return original
  const best = Math.max(...whole.map(({ abr }) => abr ?? 0))
  return whole.filter(({ abr }) => (abr ?? 0) === best)
}

const FORMATS: Partial<Record<string, (formats: Format[]) => Format[]>> = {
  Bandcamp: ofBandcamp,
  Mixcloud: ofMixcloud,
  Soundcloud: ofSoundCloud,
}

/** Names a track as its own link does, and says who made it. */
export function withTrackFacts(value: unknown): unknown {
  const track = value as TrackJson | null
  const check = checkVideoLink(track?.webpage_url ?? '')
  if (!track || !check.ok) return value
  const { extractor_key: key = '', formats, thumbnail } = track
  // Mixcloud lists there who can be heard in a mix, and the person who made it is another one.
  const artist = key === 'Mixcloud' ? null : (track.artists?.[0] ?? track.artist)
  return {
    ...track,
    id: idOnSite(check.id),
    // Of Bandcamp, the title has the artist before it.
    title: (key === 'Bandcamp' && track.track) || track.title,
    uploader: artist || track.uploader,
    ...(formats && { formats: FORMATS[key]?.(formats) ?? formats }),
    // The original picture can be very large.
    ...(thumbnail && { thumbnail: thumbnail.replace(/-original\.\w+$/, '-t500x500.jpg') }),
  }
}
