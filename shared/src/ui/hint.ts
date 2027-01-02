import type { AppName } from '@shared/facts/app/function-parts'
import { hintText, type Hint } from '@shared/facts/guide/hints'
import { newsText, useGuideStore } from '@shared/ui/guide/guide-store'
import { useAgainStore } from '@shared/ui/engines/failed-again'
import { useOfferStore } from '@shared/ui/engines/renewal-offer'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { useKeptStore } from '@shared/ui/lists/kept-store'
import { usePresetStore } from '@shared/ui/video/preset-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useUsageStore } from '@shared/ui/usage/usage-store'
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

/** What the page Saved can say above the videos, beside the news of a version. */
type GuideLine =
  { id: 'offer' } | { id: 'again'; count: number } | { id: 'usage' } | { id: 'hint'; hint: Hint }

/**
 * The one line for the page Saved, or null: how the download engine is renewed, whether failed videos are tried again, the
 * question about the use, or a hint. Ask only when the page opens, so that a line never moves what the user is about to press.
 */
export function lineNow(): GuideLine | null {
  if (!isCalm()) return null
  if (useOfferStore.getState().isOffered) return { id: 'offer' }
  const { count } = useAgainStore.getState()
  if (count > 0) return { id: 'again', count }
  if (useUsageStore.getState().usage?.asks) return { id: 'usage' }
  const { hint } = useGuideStore.getState()
  return hint && { id: 'hint', hint }
}

/** Finds out whether there is something to ask when the page opens the next time. */
export function lookAhead(): void {
  void useOfferStore.getState().look()
  void useAgainStore.getState().look()
}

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
