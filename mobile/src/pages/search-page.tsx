import { FUNCTIONS } from '@shared/facts/app/functions'
import { SITE_IDS } from '@shared/facts/sites/sites'
import { wordsIn } from '@shared/facts/search/search'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHAT_IT_CAN_DO } from '@shared/ui/guide/function-list'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useCollectionMatches, useMatches } from '@shared/ui/saved/history-list'
import { useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search/search-store'
import { IN_THE_TEXT, useTextMatches } from '@shared/ui/text/text-search'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { LinkField } from '../features/sites/link-field'
import { FailedTile, SavedTile } from '../features/saved/saved-tile'
import { TextMatches } from '../features/text/text-matches'
import { closeSearch } from '../features/app/place-store'
import { RADIUS, useColours } from '../ui/colours'
import { Icon, IconButton } from '../ui/icon'
import { Stack } from '../ui/layout'
import { LineButton } from '../ui/line-button'
import { Alert, Status, Text } from '../ui/text'

/** More are found with one more word. */
const SHOWN = 20

/** For a link that is typed, and for words: first in what was saved, then on YouTube. */
export function SearchPage() {
  const { link, state } = useVideoStore()
  const openPage = useAppStore((app) => app.openPage)
  const showFunctions = useGuideStore((guide) => guide.show)
  const { open, message, problem } = useLinkFileStore()
  const words = wordsIn(link)
  const inTexts = useTextMatches()
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: 4,
          paddingRight: 16,
          paddingVertical: 8,
        }}
      >
        <IconButton name="back" label="Back" onPress={closeSearch} />
        <LinkField />
      </View>
      <ScrollView
        contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 28 }}
        keyboardShouldPersistTaps="handled"
      >
        {state.status === 'rejected' && <Alert>{state.message}</Alert>}
        {words && <Matches words={words} />}
        {words && inTexts.length > 0 && (
          <Part title={IN_THE_TEXT}>
            <TextMatches matches={inTexts} />
          </Part>
        )}
        {words && <OnYouTube words={words} />}
        {!words && (
          <Part title="Other ways to add videos">
            <View>
              <LineButton name={FUNCTIONS.linkFile.name} onPress={() => void open()} />
              <LineButton name={WHAT_IT_CAN_DO} onPress={() => showFunctions('videos')} />
              <LineButton
                name="Which sites work"
                value={`${SITE_IDS.length}`}
                onPress={() => openPage('sites')}
              />
            </View>
            {message && <Status>{message}</Status>}
            {problem && <Alert>{problem}</Alert>}
          </Part>
        )}
      </ScrollView>
    </>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <Stack style={{ width: '100%', maxWidth: 640 }}>
    <Text isBold size="small" tone="muted" accessibilityRole="header">
      {title}
    </Text>
    {children}
  </Stack>
)

/** Those of the collection that is open under Saved come first. */
function Matches({ words }: { words: string }) {
  const found = useMatches(words)
  const inCollection = useCollectionMatches(words)
  const first = new Set(inCollection?.found.map(({ key }) => key))
  return (
    <>
      {inCollection && (
        <Found title={`Saved, in ${inCollection.name}`} found={inCollection.found} />
      )}
      <Found title="Saved" found={found.filter(({ key }) => !first.has(key))} />
    </>
  )
}

function Found({ title, found }: { title: string; found: ReturnType<typeof useMatches> }) {
  if (found.length === 0) return null
  return (
    <Part title={title}>
      <Stack gap={16} accessibilityLabel="Saved videos with these words">
        {found
          .slice(0, SHOWN)
          .map((entry) =>
            entry.kind === 'saved' ? (
              <SavedTile key={entry.key} item={entry.item} isRow />
            ) : (
              <FailedTile key={entry.key} item={entry.item} isRow />
            ),
          )}
      </Stack>
    </Part>
  )
}

function OnYouTube({ words }: { words: string }) {
  const colours = useColours()
  const search = useSearchOffer()
  return (
    <Part title="YouTube">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Search YouTube"
        onPress={search ?? undefined}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          minHeight: 48,
          marginHorizontal: -8,
          paddingHorizontal: 8,
          borderRadius: RADIUS.medium,
          backgroundColor: pressed ? colours.muted : undefined,
        })}
      >
        <Icon name="search" />
        <Text isBold numberOfLines={2} style={{ flex: 1 }}>
          Search YouTube for “{words}”
        </Text>
      </Pressable>
      <Text size="small" tone="muted">
        {SEARCH_NOTE}
      </Text>
    </Part>
  )
}
