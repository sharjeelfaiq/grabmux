import type { ListEntry } from '@shared/api'
import { canBeSaved } from '@shared/ui/list-store'
import { useResultFacts, useSearchStore, useSearchTexts } from '@shared/ui/search-store'
import { Pressable, View } from 'react-native'
import { Button } from '../ui/button'
import { Mark } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Wrap } from '../ui/layout'
import { Released } from '../ui/released'
import { SoftPicture } from '../ui/soft-picture'
import { Status, Text } from '../ui/text'
import { FailureMessage } from './failure-message'
import { closePanel, Footer, Simple } from './panel-parts'
import { AddLinksButton, UsualQuality } from './several-links'

/** What YouTube found for the words in the field. */
export function SearchPanel() {
  const { words, results, failure, more } = useSearchStore()
  const { links, status, canAskMore, end } = useSearchTexts()
  const again = () => void more()
  return (
    <Simple
      title={`Results for ${words}`}
      isWaiting={status !== null}
      footer={
        links.length > 0 && (
          <Footer note={<UsualQuality />}>
            <AddLinksButton found={{ links }} />
          </Footer>
        )
      }
    >
      {results.length > 0 && (
        <View>
          <Text tone="muted" style={{ paddingBottom: 12 }}>
            Press a result to open it, or tick videos for the queue.
          </Text>
          {results.map((entry) => (
            <Result key={entry.id} entry={entry} />
          ))}
        </View>
      )}
      {failure && (
        <FailureMessage
          failure={failure}
          onTryAgain={again}
          onReadAgain={again}
          onAnotherLink={closePanel}
        />
      )}
      {(status ?? end) && <Status tone="muted">{status ?? end}</Status>}
      {canAskMore && (
        <Wrap>
          <Button onPress={again}>Show more results</Button>
        </Wrap>
      )}
    </Simple>
  )
}

function Result({ entry }: { entry: ListEntry }) {
  const colours = useColours()
  const { ticked, tick, open } = useSearchStore()
  const facts = useResultFacts(entry)
  const { id, title, thumbnailUrl } = entry
  const isTicked = ticked.has(id)
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: colours.border,
      }}
    >
      {canBeSaved(entry) ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isTicked }}
          accessibilityLabel={`For the queue: ${title}`}
          onPress={() => tick(id, !isTicked)}
          style={{ width: 40, minHeight: 72, justifyContent: 'center' }}
        >
          <Mark isChosen={isTicked} isRound={false} />
        </Pressable>
      ) : (
        <View style={{ width: 40 }} />
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => open(entry)}
        style={({ pressed }) => [
          { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
          pressed && { backgroundColor: colours.muted },
        ]}
      >
        {({ pressed }) => (
          <>
            <Released isPressed={pressed} colour={colours.muted} />
            <View
              style={{
                width: 96,
                aspectRatio: 16 / 9,
                borderRadius: RADIUS.small,
                overflow: 'hidden',
                backgroundColor: colours.muted,
              }}
            >
              {thumbnailUrl && <SoftPicture source={{ uri: thumbnailUrl }} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text isBold numberOfLines={2}>
                {title}
              </Text>
              <Text size="small" tone="muted" numberOfLines={2}>
                {facts}
              </Text>
            </View>
          </>
        )}
      </Pressable>
    </View>
  )
}
