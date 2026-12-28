import '@shared/ui/common/grabmux'
import { create } from 'zustand'
import { useVideoStore } from '@shared/ui/video/video-store'

/** The link that Grabmux put into the field itself, so that the page can say where it is from. */
const useCopiedLinkStore = create<{ link: string | null }>(() => ({ link: null }))

/** True while the link in the field is the one that Grabmux put there. */
export function useIsCopiedLink(): boolean {
  const copied = useCopiedLinkStore((state) => state.link)
  const link = useVideoStore((state) => state.link)
  return copied !== null && copied === link
}

/** Nothing that the user typed or opened may be replaced. */
function isFree(): boolean {
  const { link, state } = useVideoStore.getState()
  return link === '' && state.status === 'empty'
}

/**
 * Puts a link that was copied in another app into the field and reads the video. For the moment
 * when Grabmux comes to the front. Answers whether there was one.
 */
export async function offerCopiedLink(): Promise<boolean> {
  if (!isFree()) return false
  const link = await grabmux.takeCopiedLink().catch(() => null)
  if (!link || !isFree()) return false
  useCopiedLinkStore.setState({ link })
  useVideoStore.getState().changeLink(link, true)
  return true
}
