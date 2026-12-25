import type { Fetch } from '../engines/releases'

/** The real ones have about 15 kB. */
const MAX_BYTES = 200_000

/** Gets a video's small picture, 320 by 180, from YouTube's picture server. */
export async function fetchPicture(videoId: string, fetch: Fetch): Promise<Uint8Array | null> {
  const name = encodeURIComponent(videoId)
  const response = await fetch(`https://i.ytimg.com/vi/${name}/mqdefault.jpg`, {
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok || response.headers.get('content-type') !== 'image/jpeg') return null
  const jpeg = new Uint8Array(await response.arrayBuffer())
  return jpeg.length > 0 && jpeg.length <= MAX_BYTES ? jpeg : null
}
