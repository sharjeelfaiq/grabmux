import { siteOf } from '@shared/sites'
import type { Fetch } from '../engines/releases'

/** The real ones of YouTube have about 15 kB. Other sites have larger ones. */
const MAX_BYTES = 800_000
const PICTURE = /^image\/(jpeg|webp|png)$/
/** A name on the internet, never a number or a computer at home. */
const PUBLIC_HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i
const AT_HOME = /\.(local|lan|home|internal|localhost|arpa)$/i

/** Gets a video's small picture from the site, without telling it who asks. */
export async function fetchPicture(
  videoId: string,
  /** Where yt-dlp says that it is. YouTube has a place for every video. */
  address: string | undefined,
  fetch: Fetch,
): Promise<Uint8Array | null> {
  const url =
    siteOf(videoId) === 'youtube'
      ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/mqdefault.jpg`
      : address
  if (!url || !isPublic(url)) return null
  const response = await fetch(url, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok || !PICTURE.test(response.headers.get('content-type') ?? '')) return null
  const picture = new Uint8Array(await response.arrayBuffer())
  return picture.length > 0 && picture.length <= MAX_BYTES ? picture : null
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
