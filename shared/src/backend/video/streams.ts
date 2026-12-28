import { idOnSite } from '@shared/facts/sites/sites'
import { checkVideoLink } from '@shared/facts/sites/video-link'

interface StreamJson {
  id?: string
  webpage_url?: string
  formats?: { format_id?: string }[]
}

/** Twitch cuts some clips once more for phones. Its numbers look like those of the real qualities. */
const isPortrait = ({ format_id: id }: { format_id?: string }) => !!id?.startsWith('portrait')

/** yt-dlp names clips and recordings in ways that no link leads to. Their own link does. */
export function withStreamNames(value: unknown): unknown {
  const video = value as StreamJson | null
  const check = checkVideoLink(video?.webpage_url ?? '')
  if (!video || !check.ok) return value
  const { formats = [] } = video
  const whole = formats.filter((format) => !isPortrait(format))
  return {
    ...video,
    id: idOnSite(check.id),
    formats: whole.length > 0 ? whole : formats,
  }
}
