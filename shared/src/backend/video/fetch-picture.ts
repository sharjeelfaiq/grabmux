import { siteOf } from '@shared/sites'
import type { Fetch } from '../engines/releases'

/** The real ones of YouTube have about 15 kB. Other sites have larger ones. */
const MAX_BYTES = 800_000
const MAX_COVER_BYTES = 3_000_000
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

/** Gets the largest picture of a video, for the cover of its file. */
export async function fetchCover(
  videoId: string,
  address: string | null,
  fetch: Fetch,
): Promise<Picture | null> {
  // YouTube has the first two only for some videos.
  const urls =
    siteOf(videoId) === 'youtube'
      ? ['maxresdefault', 'hq720', 'mqdefault'].map((name) => onYouTube(videoId, name))
      : [address]
  for (const url of urls) {
    const picture = url && (await fetchFrom(url, fetch, MAX_COVER_BYTES))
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
  // Kick does not say that its pictures are some.
  if (!response.ok || (!type && said !== 'application/octet-stream')) return null
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes.length === 0 || bytes.length > maxBytes) return null
  if (type) return { bytes, type: type as Picture['type'] }
  return isWebp(bytes) ? { bytes, type: 'webp' } : null
}

const isWebp = (bytes: Uint8Array): boolean =>
  /^RIFF.{4}WEBP$/s.test(String.fromCharCode(...bytes.subarray(0, 12)))

function isPublic(address: string): boolean {
  try {
    const { protocol, hostname, port, username } = new URL(address)
    const isName = PUBLIC_HOST.test(hostname) && !AT_HOME.test(hostname)
    return protocol === 'https:' && isName && !port && !username
  } catch {
    return false
  }
}
