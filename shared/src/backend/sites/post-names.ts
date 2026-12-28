import type { Site } from '@shared/facts/sites/sites'

interface Format {
  format_id?: string
  url?: string
  ext?: string
  vcodec?: string | null
  acodec?: string | null
}
interface PostJson {
  id?: string
  display_id?: string | null
  title?: string
  alt_title?: string | null
  uploader?: string | null
  formats?: Format[] | null
  entries?: (PostJson | null)[]
}

/** yt-dlp puts the account before the text of a post, and the number of the video after it. */
function titleOnX({ title = '', uploader }: PostJson): string {
  const start = `${uploader ?? ''} - `
  if (!uploader || !title.startsWith(start)) return title
  const text = title
    .slice(start.length)
    // A post with a video and no text has only its own link.
    .replace(/https:\/\/t\.co\/\S+/g, '')
    .replace(/ #\d+$/, '')
    .trim()
  return text || `Video by ${uploader}`
}

/** X does not say that its sound streams are AAC in M4A, like every one that it has. */
const soundOnX = (format: Format): Format =>
  format.vcodec === 'none' && !format.acodec && format.format_id?.startsWith('hls-audio-')
    ? { ...format, ext: 'm4a', acodec: 'mp4a.40.2' }
    : format

/**
 * yt-dlp names a video of X and Reddit by its file, which no link leads to. This gives it the name of
 * its post, and the title that the post has. Those of other sites stay as they are.
 */
export function withPostNames(value: unknown, site: Site): unknown {
  if (!isPost(value, site)) return value
  const { entries, formats, display_id, id } = value
  return {
    ...value,
    id: display_id ?? id,
    title: site === 'x' ? titleOnX(value) : (value.alt_title ?? value.title),
    ...(formats && { formats: site === 'x' ? formats.map(soundOnX) : formats }),
    ...(entries && { entries: entries.map((entry) => entry && withPostNames(entry, site)) }),
  }
}

const isPost = (value: unknown, site: Site): value is PostJson =>
  (site === 'x' || site === 'reddit') && typeof value === 'object' && value !== null

/** Where some sites keep the videos that people upload there. */
const OWN_FILES: Partial<Record<Site, RegExp>> = {
  reddit: /^https:\/\/([\w-]+\.)*(redd\.it|reddit\.com)\//,
  pinterest: /^https:\/\/([\w-]+\.)*pinimg\.com\//,
  snapchat: /^https:\/\/([\w-]+\.)*sc-cdn\.net\//,
  linkedin: /^https:\/\/([\w-]+\.)*licdn\.com\//,
}

/** What a post is when it has no video of its own. */
export function problemOfPost(value: unknown, site: Site): 'elsewhere' | 'unavailable' | undefined {
  const { formats: found, entries, uploader } = (value ?? {}) as PostJson
  if (entries) return undefined
  const formats = found ?? []
  // X says nothing at all about a post that was deleted or never existed.
  if (site === 'x') return formats.length === 0 && !uploader ? 'unavailable' : undefined
  const own = OWN_FILES[site]
  // A post or a short link can lead to any page, and yt-dlp can read many of them.
  return own && formats.some(({ url }) => !own.test(url ?? '')) ? 'elsewhere' : undefined
}
