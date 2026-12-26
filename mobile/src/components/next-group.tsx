import type { QueueState } from '@shared/api'
import { SHOWN_VIDEOS, useGroupRow, type GroupRow } from '@shared/ui/queue-view'
import { useState } from 'react'
import { View } from 'react-native'
import { askForNotifications } from '../store/notification-permission'
import { Button } from '../ui/button'
import { RADIUS, useColours } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { MenuButton, MoreMenu } from '../ui/more-menu'
import { moveNext } from '../ui/motion'
import { Text } from '../ui/text'
import { NextRow } from './next-row'
import { SavedPicture } from './picture'

interface NextGroupProps {
  row: GroupRow
  queue: QueueState
  isChanging: boolean
}

/** Videos of a playlist, which went to the queue together. */
export function NextGroup({ row, queue, isChanging }: NextGroupProps) {
  const colours = useColours()
  const list = useGroupRow(row, queue)
  const { name, change } = list
  const [shown, setShown] = useState(0)
  const isOpen = shown > 0
  const show = (count: number) => {
    moveNext()
    setShown(count)
  }
  const button = (label: string, onPress: () => void, isOff = false) => (
    <Button isSmall accessibilityLabel={`${label}: ${name}`} disabled={isOff} onPress={onPress}>
      {label}
    </Button>
  )
  return (
    <Stack gap={8}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <SavedPicture videoId={list.picture} style={{ width: 104, borderRadius: RADIUS.medium }} />
        <View style={{ flex: 1 }}>
          <Text isBold numberOfLines={2}>
            {name}
          </Text>
          <Text size="small" tone="muted">
            {list.about}
          </Text>
          <Text size="small">{list.counts}</Text>
        </View>
        <MoreMenu title={name}>
          {list.hasWaiting && (
            <MenuButton accessibilityLabel={`Change quality: ${name}`} onPress={list.changeQuality}>
              Change quality
            </MenuButton>
          )}
          <MenuButton accessibilityLabel={`Remove all: ${name}`} onPress={() => change('remove')}>
            Remove all
          </MenuButton>
        </MoreMenu>
      </View>
      <Wrap>
        {list.hasWaiting &&
          (list.isStarted
            ? button('Pause', () => change('pause'))
            : button('Start', () => void askForNotifications().then(() => change('start'))))}
        {list.retry && (
          <Button isSmall onPress={() => change('retry')}>
            {list.retry}
          </Button>
        )}
        <Button
          isSmall
          accessibilityState={{ expanded: isOpen }}
          onPress={() => show(isOpen ? 0 : SHOWN_VIDEOS)}
        >
          {isOpen ? 'Hide the videos' : list.show}
        </Button>
        {isChanging && list.hasWaiting && button('Move up', () => change('up'), row.isFirst)}
        {isChanging && list.hasWaiting && button('Move down', () => change('down'), row.isLast)}
      </Wrap>
      {isOpen && (
        <Stack
          accessibilityLabel={`Videos of ${name}`}
          style={{ borderLeftWidth: 1, borderLeftColor: colours.border, paddingLeft: 12 }}
        >
          {row.videos.slice(0, shown).map((video) => (
            <NextRow key={video.item.id} isChanging={isChanging} {...video} />
          ))}
          {row.videos.length > shown && (
            <Button isSmall onPress={() => show(shown + SHOWN_VIDEOS)}>
              Show more
            </Button>
          )}
        </Stack>
      )}
    </Stack>
  )
}
