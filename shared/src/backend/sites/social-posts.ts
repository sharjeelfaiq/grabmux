import { POST_SITE_LINKS } from '@shared/facts/sites/post-site-links'
import { idOnSite, nameOfSite, siteOf, type Site } from '@shared/facts/sites/sites'
import { checkVideoLink } from '@shared/facts/sites/video-link'

interface Format {
  format_id?: string
  width?: number | null
  height?: number | null
}
interface PostJson {
  webpage_url?: string
  title?: string | null
  description?: string | null
  uploader?: string | null
  formats?: Format[] | null
  thumbnail?: string | null
  thumbnails?: { url: string }[] | null
  entries?: (PostJson | null)[]
}

export const isPostSite = (site: Site): boolean => site in POST_SITE_LINKS

/** yt-dlp makes such a title where the site has none. */
const MADE_UP = /^\S+ video #\S+$/
const MOST_LETTERS = 100
/** No video has fewer lines. A smaller number is a shape. */
const SMALLEST = 100

/** LinkedIn puts the account after the text of a post, and sometimes the number of comments. */
function titleOf({ title, description, uploader }: PostJson, siteName: string): string {
  const text = title?.split(` | ${uploader}`)[0]?.trim()
  if (text && !MADE_UP.test(text)) return text
  const [line = ''] = description?.trim().split('\n') ?? []
  return line.slice(0, MOST_LETTERS) || `Video ${uploader ? `by ${uploader}` : `on ${siteName}`}`
}

const sideOf = ({ width, height }: Format) => Math.min(width ?? 0, height ?? 0)

/**
 * Bluesky keeps the file that someone uploaded, beside copies in fixed sizes. A copy that is larger than
 * the original was only stretched. For some originals only the shape is known, like 16 by 9.
 */
function withoutStretched(formats: Format[]): Format[] {
  const original = formats.find(({ format_id }) => format_id === 'blob')
  if (!original) return formats
  const copies = formats.filter((format) => format !== original)
  const side = sideOf(original)
  if (side >= SMALLEST) return [...copies.filter((copy) => sideOf(copy) <= side), original]
  const { width, height } = copies.at(-1) ?? {}
  return [...copies, { ...original, width, height }]
}

/** Pictures are taken only from the address that has them, and that of Bluesky sends to another one. */
const pictureAt = (address: string): string =>
  address.replace(
    /^https:\/\/video\.bsky\.app\/watch\/([^/]+)\//,
    (_all, account: string) => `https://video.cdn.bsky.app/hls/${account.replaceAll('%3A', ':')}/`,
  )

/** Gives a post the name that its own link has, and a title that a person would give it. */
export function withPostLink(value: unknown): unknown {
  const post = value as PostJson | null
  const check = checkVideoLink(post?.webpage_url ?? '')
  if (!post || !check.ok) return value
  const siteName = nameOfSite(siteOf(check.id))
  const titled = (one: PostJson) => ({
    ...one,
    title: titleOf(one, siteName),
    ...(one.thumbnail && { thumbnail: pictureAt(one.thumbnail) }),
    ...(one.thumbnails && {
      thumbnails: one.thumbnails.map((picture) => ({ ...picture, url: pictureAt(picture.url) })),
    }),
    ...(one.formats && { formats: withoutStretched(one.formats) }),
  })
  return {
    ...titled(post),
    id: idOnSite(check.id),
    ...(post.entries && { entries: post.entries.map((entry) => entry && titled(entry)) }),
  }
}
