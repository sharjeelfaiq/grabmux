import { isKnown, videoIdFor, type Site } from '@shared/facts/sites/sites'
import { type DetailsResult } from '@shared/backend/video/parse-details'
import { dayOf } from '@shared/backend/common/day-of'
import { pictureOf, type Pictures } from '@shared/backend/files/pictures'

interface Photo extends Pictures {
  id: string
  title: string
  availability?: string | null
  channel?: string | null
  uploader?: string | null
  upload_date?: string | null
}

/** The best size that the site gives. No smaller one takes its place. */
function largestOf({ thumbnails }: Pictures): string[] {
  const size = ({ width, height }: { width?: number | null; height?: number | null }) =>
    (width ?? 0) * (height ?? 0)
  const [largest] = [...(thumbnails ?? [])].sort((a, b) => size(b) - size(a))
  return largest ? [largest.url] : []
}

/** What Grabmux knows about a photo of a story. It has nothing that plays. */
export function storyPhoto(value: object, photo: Photo, site: Site): DetailsResult {
  const { id, title, availability, channel, uploader } = photo
  return {
    status: 'ok',
    ...(availability === 'public' && { isPublic: true }),
    infoJson: JSON.stringify(value),
    details: {
      id: isKnown(site) ? videoIdFor(site, id) : id,
      title,
      isPhoto: true,
      channel: channel ?? uploader ?? null,
      publishedOn: dayOf(photo.upload_date),
      durationSeconds: null,
      thumbnailUrl: pictureOf(photo),
      coverUrls: largestOf(photo),
      formats: [],
      isPartlyProtected: false,
      isHeldBack: false,
      subtitles: [],
      translations: [],
      chapters: [],
    },
  }
}
