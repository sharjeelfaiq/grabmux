import { siteOf } from '@shared/sites'
import type { Fetch } from '../engines/releases'

/** The real ones of YouTube have about 15 kB. Other sites have larger ones. */
const MAX_BYTES = 800_000
const MAX_COVER_BYTES = 15_000_000
/** A name on the internet, never a number or a computer at home. */
const PUBLIC_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i
const AT_HOME = /\.(local|lan|home|internal|localhost|arpa)$/i

export interface Picture {
  bytes: Uint8Array
  type: 'jpeg' | 'webp' | 'png'
}

const onYouTube = (videoId: string, name: string) =>
  `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${name}.jpg`

/** Gets a video's small picture from the site, without telling it who asks. */
export async function fetchPicture(
  videoId: string,
  /** Where yt-dlp says that it is. YouTube has a place for every video. */
  address: string | undefined,
  fetch: Fetch,
): Promise<Uint8Array | null> {
  const url = siteOf(videoId) === 'youtube' ? onYouTube(videoId, 'mqdefault') : address
  return (url && (await fetchFrom(url, fetch, MAX_BYTES))?.bytes) || null
}

/** Gets the largest picture of a video that there is. */
export async function fetchCover(
  videoId: string,
  /** Where the site has it, with the largest one first. */
  addresses: readonly string[],
  fetch: Fetch,
): Promise<Picture | null> {
  // YouTube has the first two only for some videos.
  const urls =
    siteOf(videoId) === 'youtube'
      ? ['maxresdefault', 'hq720', 'mqdefault'].map((name) => onYouTube(videoId, name))
      : addresses
  for (const url of urls) {
    const picture = await fetchFrom(url, fetch, MAX_COVER_BYTES)
    if (picture) return picture
  }
  return null
}

async function fetchFrom(url: string, fetch: Fetch, maxBytes: number): Promise<Picture | null> {
  if (!isPublic(url)) return null
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  const said = response.headers.get('content-type') ?? ''
  const [, type] = /^image\/(jpeg|webp|png)$/.exec(said) ?? []
  // Kick and LinkedIn do not say that their pictures are some.
  if (!response.ok || (!type && said !== 'application/octet-stream')) return null
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length === 0 || bytes.length > maxBytes) return null
  const seen = (type as Picture['type'] | undefined) ?? typeOf(bytes)
  return seen ? { bytes, type: seen } : null
}

/** What a file begins with tells what it is. */
function typeOf(bytes: Uint8Array): Picture['type'] | undefined {
  const start = String.fromCharCode(...bytes.subarray(0, 12))
  if (start.startsWith('\xff\xd8\xff')) return 'jpeg'
  return /^RIFF.{4}WEBP$/s.test(start) ? 'webp' : undefined
}

function isPublic(address: string): boolean {
  try {
    const { protocol, hostname, port, username } = new URL(address)
    const isName = PUBLIC_HOST.test(hostname) && !AT_HOME.test(hostname)
    return protocol === 'https:' && isName && !port && !username
  } catch {
    return false
  }
}
