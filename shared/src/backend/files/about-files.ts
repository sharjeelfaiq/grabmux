import { z } from 'zod'
import { nameOfSite, siteOf } from '@shared/facts/sites/sites'
import { linkTo } from '@shared/facts/sites/video-link'
import { tidyDescription } from '@shared/facts/text/description'
import type { VideoDetails } from '@shared/backend/video/parse-details'

const factsSchema = z.object({
  description: z.string().nullish().catch(null),
  view_count: z.number().int().nonnegative().nullish().catch(null),
  tags: z.array(z.string()).nullish().catch(null),
})

/** What everyone can read on the page of a video. */
export interface VideoFacts {
  title: string
  channel: string | null
  site: string
  link: string
  /** Like 2026-12-25. */
  published: string | null
  seconds: number | null
  views: number | null
  tags: string[]
  description: string
}

/**
 * Only these facts, one by one. What yt-dlp knows of a video also has the addresses of its streams, with
 * the user's IP address in them, and the headers that were sent.
 */
export function factsOf(
  { id, title, channel, publishedOn, durationSeconds }: VideoDetails,
  infoJson: string,
): VideoFacts {
  const facts = factsSchema.safeParse(JSON.parse(infoJson)).data
  return {
    ...{ title, channel, site: nameOfSite(siteOf(id)) },
    // Only letters that every program can read in an address.
    link: new URL(linkTo(id)).href,
    ...{ published: publishedOn, seconds: durationSeconds },
    views: facts?.view_count ?? null,
    tags: facts?.tags ?? [],
    description: facts?.description?.replace(/\r\n?/g, '\n').trim() ?? '',
  }
}

/** Only the words below the video, to keep them. */
export function descriptionIn(infoJson: string): string {
  const facts = factsSchema.safeParse(JSON.parse(infoJson)).data
  return tidyDescription(facts?.description ?? '')
}

/** Something to read, which also says where the video came from. */
export const descriptionText = ({ title, channel, link, published, description }: VideoFacts) =>
  [[title, channel, published, link].filter(Boolean).join('\n'), description]
    .filter(Boolean)
    .join('\n\n') + '\n'

/** Opens the page with a double click in Windows. */
export const linkFile = ({ link }: VideoFacts): string => `[InternetShortcut]\r\nURL=${link}\r\n`

/** For other programs. The description has a file of its own. */
export function detailsFile(facts: VideoFacts): string {
  return `${JSON.stringify({ ...facts, description: undefined }, null, 2)}\n`
}
