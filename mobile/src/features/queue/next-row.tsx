import type { QueueState } from '@shared/api'
import { canTryAgain, explain } from '@shared/facts/problems/failures'
import { nameWithSubtitles } from '@shared/facts/video/quality'
import { siteOf } from '@shared/facts/sites/sites'
import { missingSubtitlesMessage } from '@shared/facts/text/subtitles'
import { canChange, useChangeStore } from '@shared/ui/queue/change-store'
import { SAVED_LOW } from '@shared/ui/sign-in/held-back'
import { SAVED_NOTES } from '@shared/ui/downloads/progress-text'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { canMove } from '@shared/ui/queue/order'
import type { StateWord, VideoRow } from '@shared/ui/queue/queue-view'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { RADIUS } from '../../ui/colours'
import { MenuButton, MenuGroup, MoreMenu } from '../../ui/above/more-menu'
import { Text } from '../../ui/text'
import { useTravelPlace } from '../downloads/travelling-picture'
import { LogEntries } from '../problems/failure-message'
import { MoveButtons } from './move-buttons'
import { SavedPicture } from '../../ui/picture'

type Item = QueueState['items'][number]

/** A video in the list, with everything that can be done with it in its menu. */
export function NextRow({ row }: { row: VideoRow }) {
  const { item, isNext, word } = row
  const { videoId, title, quality, subtitles, state, missingSubtitles } = item
  const { place, opacity } = useTravelPlace(videoId, 'row')
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      {/* A video from a list has its title and its picture only after it was read. */}
      <SavedPicture
        key={title}
        videoId={videoId}
        place={place}
        style={{ width: 112, borderRadius: RADIUS.medium, opacity: opacity * paleness(word) }}
      />
      <View style={{ flex: 1, minHeight: 63, justifyContent: 'center' }}>
        <Text isBold numberOfLines={2} size="tile">
          {title}
        </Text>
        {state === 'failed' ? (
          <Text size="small" tone="error">
            <Text isBold size="small">
              {word}
            </Text>
            {`: ${explain(item.failure ?? 'unknown', siteOf(videoId)).title}`}
          </Text>
        ) : (
          <Text size="small" tone="muted">
            <StateWords word={word} />
            {nameWithSubtitles(quality, subtitles !== undefined)}
            {isNext && word !== 'Next' && ', next'}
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
        <ItemMenu row={row} />
      </View>
    </View>
  )
}

/** A video that needs somebody to start it is pale. */
export const paleness = (word: StateWord | null): number => (word === 'Paused' ? 0.5 : 1)

/** At the beginning of the facts. It is said and read, so its look alone means nothing. */
export const StateWords = ({ word }: { word: StateWord }) => (
  <>
    <Text isBold size="small" tone="normal">
      {word}
    </Text>
    {', '}
  </>
)

function TryAgain({ item: { id, title, failure } }: { item: Item }) {
  const retry = useQueueStore((store) => store.retry)
  if (!canTryAgain(failure ?? 'unknown')) return null
  return (
    <Button
      isSmall
      style={{ alignSelf: 'flex-start', marginTop: 4 }}
      accessibilityLabel={`Try again: ${title}`}
      onPress={() => void retry(id)}
    >
      Try again
    </Button>
  )
}

function ItemMenu({ row }: { row: VideoRow }) {
  const { item } = row
  const { id, title, state, log } = item
  const { remove, cancel } = useQueueStore()
  const change = useChangeStore((store) => store.open)
  const entry = (name: string, onPress: () => void) => (
    <MenuButton accessibilityLabel={`${name}: ${title}`} onPress={onPress}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu title={title}>
      <MenuGroup name="Open and share">{log && <LogEntries log={log} title={title} />}</MenuGroup>
      <MenuGroup name="Change">
        {canMove(row) && <MoveButtons row={row} title={title} />}
        {canChange(item) && entry('Change quality', () => void change(item))}
      </MenuGroup>
      <MenuGroup name="Remove">
        {state === 'running'
          ? entry('Cancel', () => void cancel({ id, keepPartialFiles: false }))
          : entry('Remove', () => void remove(id))}
      </MenuGroup>
    </MoreMenu>
  )
}
