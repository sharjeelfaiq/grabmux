import type { HistoryList } from '@shared/api'
import { isStatus } from '@shared/facts/statuses/status'
import { linkTo } from '@shared/facts/sites/video-link'
import { RENAME } from '@shared/ui/files/name-choices'
import { dateText } from '@shared/ui/common/date-text'
import { canListen, LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { SELECT } from '@shared/ui/saved/choice-store'
import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { useCopyStore } from '@shared/ui/saved/copy-store'
import { favouriteEntry, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import { MISSING_FILE, savedFacts } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { FORGET_PLACE, forgetPlace, useWatchedPart } from '@shared/ui/saved/place-store'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { canWatch, isPhoto } from '@shared/ui/watch/watch-store'
import { MenuButton, MoreMenu } from '@/ui/menus/more-menu'
import { select } from './choosing'

interface SavedMenuProps {
  item: HistoryList[number]
  /** Under Saved, where it has three dots and can be chosen. Elsewhere only a right click opens it. */
  isInList?: boolean
}

/** Everything that can be done with it besides opening it. */
export function SavedMenu({ item, isInList = true }: SavedMenuProps) {
  const { open, remove, askToDelete, askForName } = useHistoryStore()
  const isFavourite = useIsFavourite(item.id)
  const isUnfinished = useWatchedPart(item) !== null
  const copyLink = useCopyStore((state) => state.copyLink)
  const { id, videoId, title, file, finishedAt, bytes } = item
  const isMissing = bytes === null
  const entry = (name: string, run: () => unknown) => (
    <MenuButton aria-label={`${name}: ${title}`} onClick={() => void run()}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu
      title={title}
      hasButton={isInList}
      note={
        <>
          {isMissing && <p className="text-destructive">{MISSING_FILE}</p>}
          <p>{savedFacts(item)}</p>
          <p>{dateText(finishedAt)}</p>
          <p>{file}</p>
        </>
      }
    >
      {isInList && entry(SELECT, () => select(`saved-${id}`))}
      {canWatch(item) && entry(LISTEN_ONLY, () => useListenStore.getState().open(item))}
      {isUnfinished && entry(FORGET_PLACE, () => forgetPlace(item))}
      {(canListen(item) || isPhoto(item)) && entry('Open in another app', () => open(item, 'open'))}
      {!isMissing && entry('Show in folder', () => open(item, 'show'))}
      {!isMissing && entry(sendName(), () => useSendStore.getState().show([id]))}
      {!isMissing && entry(RENAME, () => askForName(item))}
      {entry(favouriteEntry(isFavourite), () =>
        turnFavourite(id, (problem) => useHistoryStore.setState({ problem })),
      )}
      {entry(COLLECTIONS, () => useCollectionStore.getState().showFor([item]))}
      {!isStatus(videoId) && entry(READ_TEXT, () => showTextOf(item))}
      {/* A status that a phone has sent has no address. */}
      {!isStatus(videoId) &&
        entry('Download again', () => useVideoStore.getState().changeLink(linkTo(videoId), true))}
      {!isStatus(videoId) && entry('Copy link', () => copyLink(item))}
      {entry('Remove from list', () => remove([id]))}
      {!isMissing && entry('Delete file', () => askToDelete([item]))}
    </MoreMenu>
  )
}
