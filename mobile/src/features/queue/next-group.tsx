import type { QueueState } from '@shared/api'
import { canMove, keyOf } from '@shared/ui/queue/order'
import {
  SHOWN_VIDEOS,
  useGroupRow,
  type GroupRow,
  type StateWord,
} from '@shared/ui/queue/queue-view'
import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { askForNotifications } from '../app/notification-permission'
import { Button } from '../../ui/button'
import { Beneath, RADIUS, useRaised } from '../../ui/colours'
import { Stack, Wrap } from '../../ui/layout'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { moveNext } from '../../ui/motion'
import { Text } from '../../ui/text'
import { useTravelPlace } from '../downloads/travelling-picture'
import { MoveButtons } from './move-buttons'
import { NextRow, paleness, StateWords } from './next-row'
import { MENU, PictureRow } from '../../ui/rows/picture-row'
import { Movable, useReorder } from './reorder'
import { ROW_PICTURE, SavedPicture } from '../../ui/picture'

interface NextGroupProps {
  row: GroupRow
  queue: QueueState
}

/** Videos of a playlist, which went to the queue together. */
export function NextGroup({ row, queue }: NextGroupProps) {
  const list = useGroupRow(row, queue)
  const { name, change } = list
  const { place, opacity } = useTravelPlace(list.picture, 'row')
  const [shown, setShown] = useState(0)
  const isOpen = shown > 0
  const { rows, list: videos, touches, place: spot } = useReorder(row.videos, shown)
  const show = (count: number) => {
    moveNext()
    setShown(count)
  }
  const button = (label: string, onPress: () => void) => (
    <Button variant="plain" accessibilityLabel={`${label}: ${name}`} onPress={onPress}>
      {label}
    </Button>
  )
  return (
    <Card>
      <PictureRow
        beside={MENU + 24}
        picture={
          <SavedPicture
            videoId={list.picture}
            place={place}
            style={{ ...ROW_PICTURE, opacity: opacity * paleness(row.word) }}
          />
        }
        end={
          <View style={{ marginRight: -12, marginLeft: -8 }}>
            <MoreMenu
              title={name}
              facts={
                <Text size="small" tone="muted">
                  {list.about}
                </Text>
              }
            >
              <MenuGroup name="Change">
                {canMove(row) && <MoveButtons row={row} title={name} />}
                {list.hasWaiting && (
                  <MenuButton
                    accessibilityLabel={`Change quality: ${name}`}
                    onPress={list.changeQuality}
                  >
                    Change quality
                  </MenuButton>
                )}
              </MenuGroup>
              <MenuGroup name="Remove">
                <MenuButton
                  accessibilityLabel={`Remove all: ${name}`}
                  onPress={() => change('remove')}
                >
                  Remove all
                </MenuButton>
              </MenuGroup>
            </MoreMenu>
          </View>
        }
      >
        <Text isBold numberOfLines={2} size="tile">
          {name}
        </Text>
        <Text size="small" tone="muted">
          {row.word && !SAID_BY_COUNTS.includes(row.word) && <StateWords word={row.word} />}
          {list.counts}
        </Text>
      </PictureRow>
      <Wrap style={{ marginLeft: -8 }}>
        {list.hasWaiting &&
          (list.isStarted
            ? button('Pause', () => change('pause'))
            : button('Start', () => void askForNotifications().then(() => change('start'))))}
        {list.retry && (
          <Button variant="plain" onPress={() => change('retry')}>
            {list.retry}
          </Button>
        )}
        <Button
          variant="plain"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => show(isOpen ? 0 : SHOWN_VIDEOS)}
        >
          {isOpen ? 'Hide the videos' : list.show}
        </Button>
      </Wrap>
      {isOpen && (
        <Stack style={{ paddingTop: 8 }}>
          <View
            ref={videos}
            collapsable={false}
            {...touches}
            accessibilityLabel={`Videos of ${name}`}
            style={{ gap: 12 }}
          >
            {rows.map((video) => (
              <Movable key={keyOf(video)} {...spot(video)}>
                <NextRow row={video} />
              </Movable>
            ))}
          </View>
          {row.videos.length > shown && (
            <Button variant="plain" onPress={() => show(shown + SHOWN_VIDEOS)}>
              Show more
            </Button>
          )}
        </Stack>
      )}
    </Card>
  )
}

/** So many of these stand beside the word already. */
const SAID_BY_COUNTS: readonly StateWord[] = ['Next', 'Waiting']

/** The list, what can be done with it and its videos stand on one ground. */
const Card = ({ children }: { children: ReactNode }) => (
  <View
    style={{
      ...{ gap: 8, padding: 12, borderRadius: RADIUS.large },
      backgroundColor: useRaised(),
    }}
  >
    <Beneath value="row">{children}</Beneath>
  </View>
)
