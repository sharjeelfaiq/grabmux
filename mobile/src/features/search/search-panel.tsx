import type { ListEntry } from '@shared/api'
import { canBeSaved } from '@shared/ui/lists/list-store'
import { useResultFacts, useSearchStore, useSearchTexts } from '@shared/ui/search/search-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Mark } from '../../ui/choice'
import { useRaised } from '../../ui/colours'
import { Wrap } from '../../ui/layout'
import { Pressable } from '../../ui/pressable'
import { Waiting } from '../../ui/progress/waiting'
import { SoftPicture } from '../../ui/soft-picture'
import { Status, Text } from '../../ui/text'
import { FailureMessage } from '../problems/failure-message'
import { closePanel, Footer, Simple } from '../video/panel-parts'
import { AddLinksButton, UsualQuality } from '../sites/several-links'
import { PictureRow, TICK } from '../../ui/rows/picture-row'
import { ROW_PICTURE } from '../../ui/picture'

/** What YouTube found for the words in the field. */
export function SearchPanel() {
  const { words, results, failure, more } = useSearchStore()
  const { links, status, canAskMore, end } = useSearchTexts()
  const again = () => void more()
  return (
    <Simple
      title={`Results for ${words}`}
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
      {status ? (
        <Waiting>
          <Status tone="muted">{status}</Status>
        </Waiting>
      ) : (
        end && <Status tone="muted">{end}</Status>
      )}
      {canAskMore && (
        <Wrap>
          <Button onPress={again}>Show more results</Button>
        </Wrap>
      )}
    </Simple>
  )
}

function Result({ entry }: { entry: ListEntry }) {
  const raised = useRaised()
  const { ticked, tick, open } = useSearchStore()
  const facts = useResultFacts(entry)
  const { id, title, thumbnailUrl } = entry
  const isTicked = ticked.has(id)
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      {canBeSaved(entry) ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isTicked }}
          accessibilityLabel={`For the queue: ${title}`}
          onPress={() => tick(id, !isTicked)}
          radius={20}
          inset={{ x: 4, y: 16 }}
          isInList
          // The tick stands at the edge of the page, and the room around it goes beyond.
          style={{
            ...{ width: 48, minHeight: 72, marginLeft: -12, marginRight: 4 },
            ...{ alignItems: 'center', justifyContent: 'center' },
          }}
        >
          <Mark isChosen={isTicked} isRound={false} />
        </Pressable>
      ) : (
        <View style={{ width: 40 }} />
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => open(entry)}
        isInList
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}
      >
        <PictureRow
          beside={TICK}
          picture={
            <View style={{ ...ROW_PICTURE, backgroundColor: raised }}>
              {thumbnailUrl && <SoftPicture source={{ uri: thumbnailUrl }} />}
            </View>
          }
        >
          <Text isBold numberOfLines={2}>
            {title}
          </Text>
          <Text size="small" tone="muted" numberOfLines={2}>
            {facts}
          </Text>
        </PictureRow>
      </Pressable>
    </View>
  )
}
