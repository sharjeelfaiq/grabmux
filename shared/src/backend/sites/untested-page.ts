import { readListLink } from '@shared/facts/lists/list-link'
import { checkVideoLink, linkTo } from '@shared/facts/sites/video-link'

interface PageJson {
  id?: string
  title?: string
  webpage_url?: string | null
  formats?: { protocol?: string | null }[] | null
  entries?: (PageJson | null)[]
}

/** So many videos of one page are read. */
export const MOST_ON_PAGE = 10

/** What yt-dlp can fetch by itself, so that additions/only-public.ts sees each connection. */
const CHECKED = /^(https?|m3u8|m3u8_native|http_dash_segments)$/

const withoutUnchecked = (page: PageJson): PageJson => ({
  ...page,
  ...(page.formats && {
    formats: page.formats.filter(({ protocol }) => CHECKED.test(protocol ?? 'https')),
  }),
})

/** The page on a site that nobody tested has the name that its link has in Grabmux. */
export function withPageName(value: unknown, videoId: string): unknown {
  if (typeof value !== 'object' || value === null) return value
  const page = value as PageJson
  return {
    ...withoutUnchecked(page),
    id: videoId,
    ...(page.entries && { entries: page.entries.map((entry) => entry && withoutUnchecked(entry)) }),
  }
}

/**
 * The link of a video on a site that Grabmux knows, if the page only shows that one. Then it is read
 * from there, with everything that Grabmux knows about that site.
 */
export function knownBehind(value: unknown): string | undefined {
  const { entries, webpage_url } = (value ?? {}) as PageJson
  const address = (entries?.length === 1 ? entries[0]?.webpage_url : webpage_url) ?? ''
  const check = checkVideoLink(address)
  return check.ok ? check.url : readListLink(address)?.url
}

/** The same for a video that yt-dlp found on YouTube, and that YouTube did not give out. */
export function knownInError(output: string): string | undefined {
  const [, id] = /^ERROR: \[youtube\] ([\w-]{11}): /m.exec(output) ?? []
  return id && linkTo(id)
}
