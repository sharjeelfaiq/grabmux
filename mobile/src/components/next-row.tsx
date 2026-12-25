import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/failures'
import { qualityName } from '@shared/quality'
import { siteOf } from '@shared/sites'
import { missingSubtitlesMessage } from '@shared/subtitles'
import { canChange, useChangeStore } from '@shared/ui/change-store'
import { SAVED_LOW } from '@shared/ui/held-back'
import { SAVED_NOTES } from '@shared/ui/progress-text'
import { useQueueStore } from '@shared/ui/queue-store'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { RADIUS } from '../ui/colours'
import { Stack, Wrap } from '../ui/layout'
import { MenuButton, MoreMenu } from '../ui/more-menu'
import { Text } from '../ui/text'
import { LogButtons } from './failure-message'
import { SavedPicture } from './picture'

type Item = QueueState['items'][number]

interface NextRowProps {
  item: Item
  /** The user has asked for the buttons that change the list. */
  isChanging: boolean
  /** Among those that wait. */
  isFirst: boolean
  isLast: boolean
  isNext: boolean
}

export function NextRow({ item, isChanging, isFirst, isLast, isNext }: NextRowProps) {
  const { id, videoId, title, quality, subtitles, state, missingSubtitles } = item
  const cancel = useQueueStore((store) => store.cancel)
  return (
    <Stack gap={8}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {/* A video from a list has its title and its picture only after it was read. */}
        <SavedPicture
          key={title}
          videoId={videoId}
          style={{ width: 104, borderRadius: RADIUS.medium }}
        />
        <View style={{ flex: 1 }}>
          <Text isBold numberOfLines={2}>
            {title}
          </Text>
          <Text size="small" tone="muted">
            {qualityName(quality)}
            {subtitles && ' with subtitles'}, <ItemState item={item} isNext={isNext} />
          </Text>
        </View>
        {state === 'running' && (
          <Button
            isSmall
            accessibilityLabel={`Cancel: ${title}`}
            onPress={() => void cancel({ id, keepPartialFiles: false })}
          >
            Cancel
          </Button>
        )}
        {(state === 'done' || state === 'failed') && <EndedMenu item={item} />}
      </View>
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
      {state === 'waiting' && isChanging && (
        <WaitingButtons item={item} isFirst={isFirst} isLast={isLast} />
      )}
    </Stack>
  )
}

function ItemState({ item: { state, failure, videoId }, isNext }: { item: Item; isNext: boolean }) {
  if (state === 'waiting' || state === 'running') return isNext ? 'next' : 'waiting'
  if (state !== 'failed') {
    return (
      <Text size="small" tone="success">
        saved and checked
      </Text>
    )
  }
  return (
    <Text size="small" tone="error">
      not saved: {explain(failure ?? 'unknown', siteOf(videoId)).title}
    </Text>
  )
}

function TryAgain({ item: { id, title, failure } }: { item: Item }) {
  const retry = useQueueStore((store) => store.retry)
  if (!canTryAgain(failure ?? 'unknown')) return null
  return (
    <Button
      isSmall
      style={{ alignSelf: 'flex-start' }}
      accessibilityLabel={`Try again: ${title}`}
      onPress={() => void retry(id)}
    >
      Try again
    </Button>
  )
}

function WaitingButtons({ item, ...place }: { item: Item; isFirst: boolean; isLast: boolean }) {
  const { id, title } = item
  const { move, remove } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const button = (name: string, onPress: () => void, isOff = false) => (
    <Button isSmall accessibilityLabel={`${name}: ${title}`} disabled={isOff} onPress={onPress}>
      {name}
    </Button>
  )
  return (
    <Wrap style={{ rowGap: 0 }}>
      {button('Move up', () => void move({ id, to: 'up' }), place.isFirst)}
      {button('Move down', () => void move({ id, to: 'down' }), place.isLast)}
      {button('Change', () => void change(item))}
      {button('Remove', () => void remove(id))}
    </Wrap>
  )
}

function EndedMenu({ item }: { item: Item }) {
  const { id, title, log } = item
  const remove = useQueueStore((store) => store.remove)
  const change = useChangeStore((store) => store.open)
  return (
    <MoreMenu title={title}>
      {canChange(item) && (
        <MenuButton accessibilityLabel={`Change: ${title}`} onPress={() => void change(item)}>
          Change quality
        </MenuButton>
      )}
      <MenuButton accessibilityLabel={`Remove: ${title}`} onPress={() => void remove(id)}>
        Remove
      </MenuButton>
      {log && <LogButtons key={log} log={log} title={title} />}
    </MoreMenu>
  )
}
