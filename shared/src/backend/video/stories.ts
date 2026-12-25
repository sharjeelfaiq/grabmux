import { partFor } from '@shared/sites'

/** As on instagram.com/stories/kites/123 and /stories/highlights/456. */
const ADDRESS = /\/stories\/(?:highlights\/(\d+)|([\w.]+))/
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

/** Instagram writes the same number in letters for posts and in digits for stories. */
const inDigits = (code: string): string =>
  [...code].reduce((sum, letter) => sum * 64n + BigInt(DIGITS.indexOf(letter)), 0n).toString()

interface Entry {
  id: string
  availability?: string | null
}
interface StoryJson extends Partial<Entry> {
  extractor_key?: string
  webpage_url?: string
  entries?: (Entry | null)[]
  /** From say-public.ts, because yt-dlp leaves photos out without a word. */
  grabmux_photos?: number
}

/**
 * yt-dlp names the videos of a story like posts, but as posts they cannot be opened. This gives them
 * the names that linkOnSite understands, and leaves out what the site does not call public. Everything
 * else stays as it is.
 */
export function withStoryNames(value: unknown): unknown {
  const json = value as StoryJson | null
  if (json?.extractor_key !== 'InstagramStory') return value
  const [, highlight, account] = ADDRESS.exec(json.webpage_url ?? '') ?? []
  if (!highlight && !account) return value
  const page = `stories/${highlight ? `highlights/${highlight}` : account}`
  const name = ({ id }: Entry) =>
    highlight ? partFor(page, inDigits(id)) : `${page}/${inDigits(id)}`
  const { entries, id } = json
  if (!entries) return id ? { ...json, id: name({ id }) } : value
  const videos = entries.filter((entry) => entry !== null)
  const open = videos.filter(({ availability }) => availability === 'public')
  const isPrivate = videos.some(({ availability }) => availability === 'private')
  return {
    ...json,
    id: page,
    // Without a word from the site about any of them, the answer stays open, which is a refusal.
    availability: open.length > 0 ? 'public' : isPrivate ? 'private' : null,
    entries: (open.length > 0 ? open : videos).map((entry) => ({ ...entry, id: name(entry) })),
  }
}

export const photosIn = (value: unknown): number => (value as StoryJson).grabmux_photos ?? 0
