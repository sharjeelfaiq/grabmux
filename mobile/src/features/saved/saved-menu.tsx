import type { HistoryList } from '@shared/api'
import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { SELECT, useChoiceStore } from '@shared/ui/saved/choice-store'
import { useCopyStore } from '@shared/ui/saved/copy-store'
import { dateText } from '@shared/ui/common/date-text'
import { favouriteEntry, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import { MISSING_FILE, savedFacts } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { FORGET_PLACE, forgetPlace, useWatchedPart } from '@shared/ui/saved/place-store'
import { RENAME } from '@shared/ui/files/name-choices'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { canListen, LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { canWatch, isPhoto } from '@shared/ui/watch/watch-store'
import { isStatus } from '@shared/facts/statuses/status'
import { linkTo } from '@shared/facts/sites/video-link'
import { savedFile } from '../../platform/saving'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { Text } from '../../ui/text'
import { GOOGLE_DRIVE, share, toDrive, useHasDrive } from './share'

/** Everything that can be done with it besides opening it. */
export function SavedMenu({ item, canSelect }: { item: HistoryList[number]; canSelect: boolean }) {
  const { open, remove, askToDelete, askForName } = useHistoryStore()
  const copyLink = useCopyStore((state) => state.copyLink)
  const isFavourite = useIsFavourite(item.id)
  const hasDrive = useHasDrive()
  const isUnfinished = useWatchedPart(item) !== null
  const { id, videoId, title, file, finishedAt, bytes } = item
  const isThere = bytes !== null
  const isOnline = !isStatus(videoId)
  const say = (problem: string | null) => useHistoryStore.setState({ problem })
  const entry = (name: string, onPress: () => void, isDeleting = false) => (
    <MenuButton accessibilityLabel={`${name}: ${title}`} isDeleting={isDeleting} onPress={onPress}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu
      title={title}
      facts={
        <>
          {!isThere && <Text tone="error">{MISSING_FILE}</Text>}
          <Text size="small" tone="muted">
            {savedFacts(item)}, {dateText(finishedAt)}
          </Text>
          <Text size="small" tone="muted">
            {savedFile(file).name}
          </Text>
        </>
      }
    >
      <MenuGroup name="Open and share">
        {canSelect && entry(SELECT, () => useChoiceStore.getState().toggle(`saved-${id}`))}
        {isThere && !item.files && entry('Share', () => void share(file).then(say))}
        {isThere &&
          !item.files &&
          hasDrive &&
          entry(GOOGLE_DRIVE, () => void toDrive(file).then(say))}
        {isThere &&
          canWatch(item) &&
          entry(LISTEN_ONLY, () => useListenStore.getState().open(item))}
        {isThere && isUnfinished && entry(FORGET_PLACE, () => forgetPlace(item))}
        {isThere &&
          (canListen(item) || isPhoto(item)) &&
          entry('Open in another app', () => void open(item, 'open'))}
        {isThere && entry('Show in folder', () => void open(item, 'show'))}
        {isThere && entry(sendName('pc'), () => useSendStore.getState().show([id], 'pc'))}
        {isOnline && entry('Copy link', () => void copyLink(item))}
      </MenuGroup>
      <MenuGroup name="Change">
        {entry(favouriteEntry(isFavourite), () => void turnFavourite(id, say))}
        {entry(COLLECTIONS, () => useCollectionStore.getState().showFor([item]))}
        {isThere && entry(RENAME, () => askForName(item))}
        {isOnline && entry(READ_TEXT, () => showTextOf(item))}
        {isOnline &&
          entry('Download again', () => useVideoStore.getState().changeLink(linkTo(videoId), true))}
      </MenuGroup>
      <MenuGroup name="Remove">{entry('Remove from list', () => void remove([id]))}</MenuGroup>
      <MenuGroup name="Delete">
        {isThere && entry('Delete file', () => askToDelete([item]), true)}
      </MenuGroup>
    </MoreMenu>
  )
}
