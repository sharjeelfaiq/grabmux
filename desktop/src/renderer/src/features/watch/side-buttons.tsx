import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { FavouriteButton } from '@/features/saved/favourite'
import { IconButton } from '@/ui/icon'
import { WatchOptions } from './watch-options'

/** Of a button on the picture. Its ground is solid, so it can be read on bright and on dark ones. */
export const ON_PICTURE = 'bg-background'
const ROUND = `${ON_PICTURE} size-12 rounded-[24px] low:size-10`

/**
 * What is often done with a video, on the lower right. In a low window they stand beside each other, so
 * that they leave the buttons above them free.
 */
interface SideButtonsProps {
  now: Watched
  /** Where the video is, and how long it is. */
  time: { now: number; all: number }
}

export function SideButtons({ now, time }: SideButtonsProps) {
  const { change, openElsewhere } = useWatchStore()
  return (
    <div className="absolute right-4 bottom-20 flex flex-col gap-2 md:right-7 [@media(max-height:780px)]:flex-row low:bottom-14 low:gap-1">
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
        onClick={() => useCollectionStore.getState().showFor([now.item])}
        className={ROUND}
      />
      <WatchOptions now={now} time={time} className={ROUND} />
    </div>
  )
}
