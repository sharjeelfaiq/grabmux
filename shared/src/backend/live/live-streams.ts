import { canRecord } from '@shared/facts/live/live'
import { isLivePage } from '@shared/facts/sites/live-page'
import { idOnSite, type Site } from '@shared/facts/sites/sites'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import type { VideoFormat } from '@shared/backend/video/details-schema'

interface LiveJson {
  is_live?: boolean | null
  title?: string | null
  description?: string | null
  webpage_url?: string
}

const isRunning = (value: unknown): value is LiveJson =>
  (value as LiveJson | null)?.is_live === true

/** yt-dlp ends the title of a stream with the time. */
const TIME = / \d{4}-\d\d-\d\d \d\d:\d\d$/

/**
 * Names a stream that is still running by the page of its channel, because the number that yt-dlp has
 * leads nowhere. Twitch has the real title in another place.
 */
export function withLiveNames(value: unknown, site: Site): unknown {
  if (!isRunning(value)) return value
  const { webpage_url: url = '', title, description } = value
  const check = checkVideoLink(url)
  // The link of one recording has a name and a title of its own.
  if (!check.ok || !isLivePage(check.id)) return value
  const time = TIME.exec(title ?? '')?.[0] ?? ''
  const words = description?.trim().replace(/\s+/g, ' ')
  return {
    ...value,
    id: idOnSite(check.id),
    ...(site === 'twitch' && words && { title: words + time }),
  }
}

/** Only these can be recorded piece by piece. Nothing for sites where that was not tried. */
export const recordable = (site: Site, formats: VideoFormat[]): VideoFormat[] =>
  canRecord(site) ? formats.filter(({ protocol }) => /^m3u8/.test(protocol ?? '')) : []

/** YouTube keeps only the last hours in these while it makes the video. */
const INCOMPLETE = /\(Last \d+ hours\)|\(incomplete\)/i
export const complete = (formats: VideoFormat[]): VideoFormat[] =>
  formats.filter(({ format_note: note }) => !INCOMPLETE.test(note ?? ''))
