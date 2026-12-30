import './grabmux'
import { siteOf } from '@shared/facts/sites/sites'

/** The lists work just as well without a picture. */
export const loadPicture = (videoId: string): Promise<string | null> =>
  grabmux.getPicture({ videoId }).catch(() => null)

/** Hands over the small picture of a video, and nothing after the answered function was called. */
export function showPicture(
  /** Null when no picture is needed from there. */
  videoId: string | null,
  show: (address: string | null) => void,
): () => void {
  if (videoId === null) return () => undefined
  let isWanted = true
  void loadPicture(videoId).then((address) => isWanted && show(address))
  return () => void (isWanted = false)
}

/** Of YouTube there is a larger picture for most videos, in place of the small one of the lists. */
export const largePicture = (videoId: string): string | null =>
  siteOf(videoId) === 'youtube'
    ? `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hq720.jpg`
    : null
