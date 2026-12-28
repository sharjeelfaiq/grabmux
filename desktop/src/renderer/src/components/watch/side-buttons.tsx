import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { FavouriteButton } from '@/components/favourite'
import { IconButton } from '@/components/ui/icon'
import { WatchOptions } from './watch-options'

/** They can be read on bright and on dark pictures. */
const ROUND = 'size-12 rounded-full bg-tag'

/**
 * What is often done with a video, on the lower right. In a low window they stand beside each other, so
 * that they leave the buttons above them free.
 */
export function SideButtons({ now, seconds }: { now: Watched; seconds: number }) {
  const { change, openElsewhere } = useWatchStore()
  return (
    <div className="absolute right-4 bottom-20 flex flex-col gap-2 md:right-7 [@media(max-height:720px)]:flex-row">
      <FavouriteButton id={now.item.id} onProblem={(note) => change({ note })} className={ROUND} />
      <IconButton
        name="folder"
        label="Show in folder"
        onClick={() => void openElsewhere('show')}
        className={ROUND}
      />
      <IconButton
        name="collections"
        label={COLLECTIONS}
        onClick={() => useCollectionStore.getState().showFor(now.item)}
        className={ROUND}
      />
      <WatchOptions now={now} seconds={seconds} className={ROUND} />
    </div>
  )
}
