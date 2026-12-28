import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { qualityName } from '@shared/facts/video/quality'
import { SELECT, useChoiceStore, useIsChoosing } from '@shared/ui/saved/choice-store'
import { dateText } from '@shared/ui/common/date-text'
import { useIsFavourite } from '@shared/ui/saved/favourites'
import { shortFacts, useCopied, useFailedRow } from '@shared/ui/saved/history-list'
import { useWatchedPart } from '@shared/ui/saved/place-store'
import { useOpenSaved } from '@shared/ui/listen/listen-view'
import type { ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS, TAG, useColours } from '../../ui/colours'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { useIsTight } from '../../ui/letters'
import { MENU } from '../../ui/rows/picture-row'
import { Status, Text } from '../../ui/text'
import { LogEntries } from '../problems/failure-message'
import { Choosable, ChosenMark } from './choosing'
import { FavouriteMark } from './favourite'
import { useIsAway, usePicturePlace } from './picture-places'
import { SavedFiles } from './saved-files'
import { SavedMenu } from './saved-menu'
import { ROW_PICTURE, SavedPicture, Tag } from '../../ui/picture'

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

/** How far a long video was watched. What is missing is dark, so the yellow is seen on every picture. */
function WatchedLine({ share }: { share: number }) {
  const colours = useColours()
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 4,
        backgroundColor: TAG,
      }}
    >
      <View
        testID="watched"
        style={{ width: `${share * 100}%`, height: '100%', backgroundColor: colours.primary }}
      />
    </View>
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
  const entry = (name: string, onPress: () => void) => (
    <MenuButton accessibilityLabel={`${name}: ${title}`} onPress={onPress}>
      {name}
    </MenuButton>
  )
  return (
    <Around
      shape={shape}
      title={title}
      isChoosing={useIsChoosing() && onHold !== undefined}
      menu={
        <MoreMenu
          title={title}
          facts={
            <>
              <Text>{message}</Text>
              <Text size="small" tone="muted">
                {qualityName(item.quality)}, {dateText(item.failedAt)}
              </Text>
            </>
          }
        >
          <MenuGroup name="Open and share">
            {onHold && entry(SELECT, () => useChoiceStore.getState().toggle(key))}
            {entry('Copy link', copyLink)}
            {log && <LogEntries log={log} title={title} />}
          </MenuGroup>
          <MenuGroup name="Remove">{entry('Remove from list', remove)}</MenuGroup>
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
  row: { borderRadius: ROW_PICTURE.borderRadius },
} as const satisfies Record<Shape, object>

const BESIDE = { flexDirection: 'row', gap: 14, alignItems: 'flex-start' } as const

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
  const isTight = useIsTight(ROW_PICTURE.width + 54 + MENU)
  return (
    <View style={isRow && (isTight ? { gap: 6 } : BESIDE)}>
      <View style={isRow && { width: ROW_PICTURE.width }}>{picture}</View>
      <View
        pointerEvents={isChoosing ? 'none' : 'auto'}
        importantForAccessibility={isChoosing ? 'no-hide-descendants' : 'auto'}
        style={{
          flex: isRow && !isTight ? 1 : undefined,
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
