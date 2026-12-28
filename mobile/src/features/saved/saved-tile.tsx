import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { qualityName } from '@shared/facts/video/quality'
import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { SELECT, useChoiceStore, useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCopyStore } from '@shared/ui/saved/copy-store'
import { dateText } from '@shared/ui/common/date-text'
import { favouriteEntry, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import {
  MISSING_FILE,
  savedFacts,
  shortFacts,
  useCopied,
  useFailedRow,
} from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { FORGET_PLACE, forgetPlace, useWatchedPart } from '@shared/ui/saved/place-store'
import { RENAME } from '@shared/ui/files/name-choices'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { canListen, LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { useOpenSaved } from '@shared/ui/listen/listen-view'
import { canWatch, isPhoto } from '@shared/ui/watch/watch-store'
import { isStatus } from '@shared/facts/statuses/status'
import { linkTo } from '@shared/facts/sites/video-link'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { savedFile } from '../../platform/saving'
import { Button } from '../../ui/button'
import { RADIUS, useColours } from '../../ui/colours'
import { MenuButton, MenuNote, MoreMenu } from '../../ui/above/more-menu'
import { Status, Text } from '../../ui/text'
import { LogButtons } from '../problems/failure-message'
import { Choosable, ChosenMark } from './choosing'
import { FavouriteMark } from './favourite'
import { useIsAway, usePicturePlace } from './picture-places'
import { SavedFiles } from './saved-files'
import { SavedPicture, Tag } from '../../ui/picture'
import { share } from './share'

/** Where a video stands: large and alone, in the grid, or in a list beside its picture. */
type Shape = 'large' | 'tile' | 'row'

interface SavedTileProps {
  item: HistoryList[number]
  isLarge?: boolean
  isRow?: boolean
  /** Where several can be chosen. */
  onHold?: (key: string) => void
}

/** A saved video. Its picture plays it, or opens a file of another kind. */
export function SavedTile({ item, isLarge, isRow, onHold }: SavedTileProps) {
  const key = `saved-${item.id}`
  const press = useOpenSaved(item)
  const note = useCopied(item)
  const isFavourite = useIsFavourite(item.id)
  const watched = useWatchedPart(item)
  const place = usePicturePlace(item.id)
  const isAway = useIsAway(item.id)
  const { videoId, title, durationSeconds, bytes } = item
  const isMissing = bytes === null
  const shape = isLarge ? 'large' : isRow ? 'row' : 'tile'
  const isChoosing = useIsChoosing() && onHold !== undefined
  return (
    <Around
      shape={shape}
      title={title}
      facts={shortFacts(item)}
      isChoosing={isChoosing}
      menu={<SavedMenu item={item} canSelect={onHold !== undefined} />}
      picture={
        <Choosable
          id={key}
          title={title}
          label={`${press.name}: ${title}${isFavourite ? ', favourite' : ''}${watched ? `, ${watched.text}` : ''}`}
          open={isMissing ? null : press.run}
          onHold={onHold}
          radius={CORNERS[shape].borderRadius}
        >
          <SavedPicture
            videoId={videoId}
            isPale={isMissing}
            place={place}
            style={{ ...CORNERS[shape], opacity: isAway ? 0 : 1 }}
          >
            {isLarge && press.isPlayed && !isChoosing && (
              <Tag style={{ left: 16, bottom: 12 }}>{press.name}</Tag>
            )}
            {durationSeconds !== null && (
              <Tag style={isLarge ? { right: 16, bottom: 12 } : { right: 6, bottom: 6 }}>
                {formatDuration(durationSeconds)}
              </Tag>
            )}
            {isFavourite && <FavouriteMark />}
            {watched && <WatchedLine share={watched.share} />}
            {onHold && <ChosenMark id={key} />}
          </SavedPicture>
        </Choosable>
      }
    >
      {isMissing && (
        <Text size="small" tone="error">
          Missing file
        </Text>
      )}
      {item.files && <SavedFiles item={{ ...item, files: item.files }} />}
      {note && <Copied>{note}</Copied>}
    </Around>
  )
}

/** How far a long video was watched. */
function WatchedLine({ share }: { share: number }) {
  const colours = useColours()
  return (
    <View
      testID="watched"
      style={{
        ...{ position: 'absolute', left: 0, bottom: 0, height: 4, width: `${share * 100}%` },
        backgroundColor: colours.primary,
      }}
    />
  )
}

/** Everything that can be done with it besides opening it. */
function SavedMenu({ item, canSelect }: { item: HistoryList[number]; canSelect: boolean }) {
  const { open, remove, askToDelete } = useHistoryStore()
  const copyLink = useCopyStore((state) => state.copyLink)
  const isFavourite = useIsFavourite(item.id)
  const isUnfinished = useWatchedPart(item) !== null
  const { id, videoId, title, file, finishedAt, bytes } = item
  const isMissing = bytes === null
  const entry = (name: string, onPress: () => void) => (
    <MenuButton accessibilityLabel={`${name}: ${title}`} onPress={onPress}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu title={title}>
      {canSelect && entry(SELECT, () => useChoiceStore.getState().toggle(`saved-${id}`))}
      {!isMissing && (
        <>
          {!item.files &&
            entry(
              'Share',
              () => void share(file).then((problem) => useHistoryStore.setState({ problem })),
            )}
          {canWatch(item) && entry(LISTEN_ONLY, () => useListenStore.getState().open(item))}
          {isUnfinished && entry(FORGET_PLACE, () => forgetPlace(item))}
          {(canListen(item) || isPhoto(item)) &&
            entry('Open in another app', () => void open(item, 'open'))}
          {entry('Show in folder', () => void open(item, 'show'))}
          {entry(sendName(), () => useSendStore.getState().show([id]))}
          {entry(RENAME, () => useHistoryStore.getState().askForName(item))}
        </>
      )}
      {entry(
        favouriteEntry(isFavourite),
        () => void turnFavourite(id, (problem) => useHistoryStore.setState({ problem })),
      )}
      {entry(COLLECTIONS, () => useCollectionStore.getState().showFor([item]))}
      {!isStatus(videoId) && (
        <>
          {entry(READ_TEXT, () => showTextOf(item))}
          {entry('Download again', () =>
            useVideoStore.getState().changeLink(linkTo(videoId), true),
          )}
          {entry('Copy link', () => void copyLink(item))}
        </>
      )}
      {entry('Remove from list', () => void remove([id]))}
      {!isMissing && entry('Delete file', () => askToDelete([item]))}
      <MenuNote>
        {isMissing && <Text tone="error">{MISSING_FILE}</Text>}
        <Text size="small" tone="muted">
          {savedFacts(item)}
        </Text>
        <Text size="small" tone="muted">
          {dateText(finishedAt)}
        </Text>
        <Text size="small" tone="muted">
          {savedFile(file).name}
        </Text>
      </MenuNote>
    </MoreMenu>
  )
}

interface FailedTileProps extends Pick<SavedTileProps, 'isRow' | 'onHold'> {
  item: FailedList[number]
}

/** A download that failed for good, with its reason. */
export function FailedTile({ item, isRow, onHold }: FailedTileProps) {
  const key = `failed-${item.id}`
  const { reason, message, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  const shape = isRow ? 'row' : 'tile'
  return (
    <Around
      shape={shape}
      title={title}
      isChoosing={useIsChoosing() && onHold !== undefined}
      menu={
        <MoreMenu title={title}>
          {onHold && (
            <MenuButton
              accessibilityLabel={`${SELECT}: ${title}`}
              onPress={() => useChoiceStore.getState().toggle(key)}
            >
              {SELECT}
            </MenuButton>
          )}
          <MenuNote>
            <Text>{message}</Text>
            <Text size="small" tone="muted">
              {qualityName(item.quality)}, {dateText(item.failedAt)}
            </Text>
          </MenuNote>
          <MenuButton accessibilityLabel={`Copy link: ${title}`} onPress={copyLink}>
            Copy link
          </MenuButton>
          <MenuButton accessibilityLabel={`Remove from list: ${title}`} onPress={remove}>
            Remove from list
          </MenuButton>
          {log && <LogButtons log={log} title={title} />}
        </MoreMenu>
      }
      picture={
        <Choosable
          id={key}
          title={title}
          label={null}
          open={null}
          onHold={onHold}
          radius={CORNERS[shape].borderRadius}
        >
          <SavedPicture videoId={item.videoId} isPale style={CORNERS[shape]}>
            {onHold && <ChosenMark id={key} />}
          </SavedPicture>
        </Choosable>
      }
    >
      <Text size="small" tone="error">
        {reason}
      </Text>
      <Button
        variant="plain"
        style={{ alignSelf: 'flex-start', marginLeft: -8 }}
        accessibilityLabel={`Try again: ${title}`}
        onPress={retry}
      >
        Try again
      </Button>
      {note && <Copied>{note}</Copied>}
    </Around>
  )
}

/** The words below a picture in the grid: two lines of the title and one below it. */
const WORDS = 2 * 20 + 19
/** With so much room, all pictures of the grid stand in straight rows. */
export const tileHeight = (width: number, fontScale: number): number =>
  (width * 9) / 16 + 8 + WORDS * fontScale

const CORNERS = {
  large: { borderRadius: 0 },
  tile: { borderRadius: RADIUS.large },
  row: { borderRadius: RADIUS.medium },
} as const satisfies Record<Shape, object>

interface AroundProps {
  shape: Shape
  title: string
  facts?: string
  picture: ReactNode
  menu: ReactNode
  /** Then nothing beside the picture belongs to this one alone. */
  isChoosing: boolean
  children: ReactNode
}

/** The picture with its title, one line of facts and the menu. */
function Around({ shape, title, facts, picture, menu, isChoosing, children }: AroundProps) {
  const isRow = shape === 'row'
  const isLarge = shape === 'large'
  const { fontScale } = useWindowDimensions()
  return (
    <View style={isRow && { flexDirection: 'row', gap: 14, alignItems: 'flex-start' }}>
      <View style={isRow && { width: 112 }}>{picture}</View>
      <View
        pointerEvents={isChoosing ? 'none' : 'auto'}
        importantForAccessibility={isChoosing ? 'no-hide-descendants' : 'auto'}
        style={{
          flex: isRow ? 1 : undefined,
          flexDirection: 'row',
          paddingTop: isRow ? 0 : 8,
          paddingLeft: isLarge ? 20 : 0,
          paddingRight: isLarge ? 8 : 0,
          // The room around the three dots goes over the edge of the picture.
          marginRight: isLarge ? 0 : -12,
        }}
      >
        <View style={{ flex: 1, minHeight: shape === 'tile' ? WORDS * fontScale : 0 }}>
          <Text isBold numberOfLines={2} size={isLarge ? 'large' : 'tile'}>
            {title}
          </Text>
          {facts && (
            <Text size="small" tone="muted">
              {facts}
            </Text>
          )}
          {children}
        </View>
        <View style={{ marginTop: isLarge ? -8 : -14, opacity: isChoosing ? 0 : 1 }}>{menu}</View>
      </View>
    </View>
  )
}

const Copied = ({ children }: { children: ReactNode }) => (
  <Status size="small" tone="muted">
    {children}
  </Status>
)
