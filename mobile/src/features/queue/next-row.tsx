import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/facts/problems/failures'
import { nameWithSubtitles } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import { missingSubtitlesMessage } from '@shared/facts/text/subtitles'
import { canChange, useChangeStore } from '@shared/ui/queue/change-store'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import type { VideoRow } from '@shared/ui/queue/queue-view'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS } from '../../ui/colours'
import { MenuButton, MoreMenu } from '../../ui/more-menu'
import { Text } from '../../ui/text'
import { useTravelPlace } from '../downloads/travelling-picture'
import { LogButtons } from '../problems/failure-message'
import { SavedPicture } from '../../ui/picture'

type Item = QueueState['items'][number]

/** A video in the list, with everything that can be done with it in its menu. */
export function NextRow({ item, isFirst, isLast, isNext }: VideoRow) {
  const { videoId, title, quality, subtitles, state, missingSubtitles } = item
  const { place, opacity } = useTravelPlace(videoId, 'row')
  return (
    <View style={{ flexDirection: 'row', gap: 14 }}>
      {/* A video from a list has its title and its picture only after it was read. */}
      <SavedPicture
        key={title}
        videoId={videoId}
        place={place}
        style={{ width: 112, borderRadius: RADIUS.medium, opacity }}
      />
      <View style={{ flex: 1, minHeight: 63, justifyContent: 'center' }}>
        <Text isBold numberOfLines={2} style={{ fontSize: 15, lineHeight: 20 }}>
          {title}
        </Text>
        {state === 'failed' ? (
          <Text size="small" tone="error">
            {explain(item.failure ?? 'unknown', siteOf(videoId)).title}
          </Text>
        ) : (
          <Text size="small" tone="muted">
            {nameWithSubtitles(quality, subtitles !== undefined)}
            {state === 'done' ? ', saved' : isNext ? ', next' : ''}
          </Text>
        )}
        {missingSubtitles.length > 0 && (
          <Text size="small">{missingSubtitlesMessage(missingSubtitles)}</Text>
        )}
        {item.isHeldBack && <Text size="small">{SAVED_LOW}</Text>}
        {item.notes.map((note) => (
          <Text key={note} size="small">
            {SAVED_NOTES[note]}
          </Text>
        ))}
        {state === 'failed' && <TryAgain item={item} />}
      </View>
      <View style={{ marginRight: -12, marginLeft: -8, justifyContent: 'center' }}>
        <ItemMenu item={item} isFirst={isFirst} isLast={isLast} />
      </View>
    </View>
  )
}

function TryAgain({ item: { id, title, failure } }: { item: Item }) {
  const retry = useQueueStore((store) => store.retry)
  if (!canTryAgain(failure ?? 'unknown')) return null
  return (
    <Button
      variant="plain"
      style={{ alignSelf: 'flex-start', marginLeft: -8 }}
      accessibilityLabel={`Try again: ${title}`}
      onPress={() => void retry(id)}
    >
      Try again
    </Button>
  )
}

interface ItemMenuProps {
  item: Item
  isFirst: boolean
  isLast: boolean
}

function ItemMenu({ item, ...place }: ItemMenuProps) {
  const { id, title, state, log } = item
  const { move, remove, cancel } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const entry = (name: string, onPress: () => void, isOff?: boolean) => (
    <MenuButton
      accessibilityLabel={`${name}: ${title}`}
      disabled={isOff}
      staysOpen={isOff !== undefined}
      onPress={onPress}
    >
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu title={title}>
      {state === 'waiting' && (
        <>
          {entry('Move up', () => void move({ id, to: 'up' }), place.isFirst)}
          {entry('Move down', () => void move({ id, to: 'down' }), place.isLast)}
        </>
      )}
      {canChange(item) && entry('Change quality', () => void change(item))}
      {state === 'running'
        ? entry('Cancel', () => void cancel({ id, keepPartialFiles: false }))
        : entry('Remove', () => void remove(id))}
      {log && <LogButtons key={log} log={log} title={title} />}
    </MoreMenu>
  )
}
