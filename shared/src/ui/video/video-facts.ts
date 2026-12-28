import type { Video } from '@shared/api'
import { nameOfSite, siteOf } from '@shared/facts/sites/sites'

/** The line below the title of a video. Its length stands on the picture. */
export function videoFacts({ id, channel, chapters }: Video): string {
  const site = nameOfSite(siteOf(id))
  const { length } = chapters
  const count = length > 0 && (length === 1 ? '1 chapter' : `${length} chapters`)
  return [channel ? `${channel} on ${site}` : site, count].filter(Boolean).join(', ')
}

/** Of YouTube there is a larger picture for most videos, in place of the small one of the lists. */
export const largePicture = (videoId: string): string | null =>
  siteOf(videoId) === 'youtube'
    ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hq720.jpg`
    : null
