import '@shared/ui/common/grabmux'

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
