import type { AppName } from '@shared/facts/app/function-parts'
import { hintText, type Hint } from '@shared/facts/guide/hints'
import { newsText, useGuideStore } from '@shared/ui/guide/guide-store'
import { useAgainStore } from '@shared/ui/engines/failed-again'
import { useOfferStore } from '@shared/ui/engines/renewal-offer'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { usePresetStore } from '@shared/ui/video/preset-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { isWithoutNews } from './news'

/** Nothing else wants an answer from the user. */
const isCalm = (): boolean =>
  isWithoutNews() &&
  !useQueueStore.getState().queue?.cutOff &&
  useVideoStore.getState().state.status === 'empty'

/** Does what the hint is about, or leads there. */
function follow(hint: Hint): void {
  const { show } = useGuideStore.getState()
  switch (hint.id) {
    case 'follow':
      return useKeptStore.getState().openToFollow(hint.link)
    case 'collections':
      return useCollectionStore.getState().showCollections()
    case 'preset':
      return usePresetStore.getState().openNew(hint.wish)
    case 'several':
      return show('videos', 'linkFile')
    case 'watch':
    case 'share':
      return show('videos', hint.id)
  }
}

/**
 * The one hint for the page Saved, or null. Ask only when the page opens, so that a hint never moves
 * what the user is about to press.
 */
export const hintNow = (): Hint | null => (isCalm() ? useGuideStore.getState().hint : null)

/** Whether the page Saved asks now, once, how the download engine is renewed. */
export const isOfferNow = (): boolean => isCalm() && useOfferStore.getState().isOffered

/** How many failed videos the page Saved asks about now, because a newer download engine is there. */
export const againNow = (): number => (isCalm() ? useAgainStore.getState().count : 0)

/** What the line says, and what its two buttons do. */
export function hintLine(hint: Hint, app: AppName) {
  const { end } = useGuideStore.getState()
  return {
    ...hintText(hint, app),
    close: () => end(hint),
    use: () => {
      end(hint)
      follow(hint)
    },
  }
}

/** The line that says once what came with a new version. Null when there is nothing to say. */
export function useNews() {
  const { news, closeNews, show } = useGuideStore()
  if (news.length === 0) return null
  return {
    text: newsText(news),
    button: 'Show what is new',
    close: closeNews,
    use: () => {
      closeNews()
      show('videos', news)
    },
  }
}
