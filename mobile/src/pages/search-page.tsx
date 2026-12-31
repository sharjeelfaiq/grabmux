import { FUNCTIONS } from '@shared/facts/app/functions'
import { SITE_IDS } from '@shared/facts/sites/sites'
import { wordsIn } from '@shared/facts/search/search'
import { useAppStore } from '@shared/ui/app/app-store'
import { WHAT_IT_CAN_DO } from '@shared/ui/guide/function-list'
import { useGuideStore } from '@shared/ui/guide/guide-store'
import { useCollectionMatches, useMatches } from '@shared/ui/saved/history-list'
import { useLinkFileStore } from '@shared/ui/saved/link-file-store'
import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search/search-store'
import {
  BELOW_THE_VIDEO,
  IN_THE_TEXT,
  useBelowMatches,
  useTextMatches,
} from '@shared/ui/text/text-search'
import { useVideoStore } from '@shared/ui/video/video-store'
import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { LinkField } from '../features/sites/link-field'
import { FailedTile, SavedTile } from '../features/saved/saved-tile'
import { TextMatches } from '../features/text/text-matches'
import { Titled } from '../features/app/title-ground'
import { closeSearch } from '../features/app/place-store'
import { Icon, IconButton } from '../ui/icon'
import { Stack } from '../ui/layout'
import { RowButton, Rows } from '../ui/rows/group'
import { LineButton } from '../ui/rows/line-button'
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
  const below = useBelowMatches()
  return (
    <Titled
      title={
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 4,
              paddingVertical: 8,
            }}
          >
            <IconButton name="back" label="Back" onPress={closeSearch} />
            <LinkField />
          </View>
          {state.status === 'rejected' && (
            // Below the words in the field.
            <Alert size="small" style={{ paddingLeft: 72, paddingRight: 20, paddingBottom: 8 }}>
              {state.message}
            </Alert>
          )}
        </>
      }
    >
      {(scrolling) => (
        <ScrollView
          {...scrolling}
          contentContainerStyle={{ padding: 20, paddingTop: 8, gap: 28 }}
          keyboardShouldPersistTaps="handled"
        >
          {words && <Matches words={words} />}
          {words && inTexts.length > 0 && (
            <Part title={IN_THE_TEXT}>
              <TextMatches matches={inTexts} />
            </Part>
          )}
          {words && below.length > 0 && (
            <Part title={BELOW_THE_VIDEO}>
              <TextMatches matches={below} />
            </Part>
          )}
          {words && <OnYouTube words={words} />}
          {!words && (
            <Part title="Other ways to add videos">
              <Rows>
                <LineButton name={FUNCTIONS.linkFile.name} onPress={() => void open()} />
                <LineButton name={WHAT_IT_CAN_DO} onPress={() => showFunctions('videos')} />
                <LineButton
                  name="Which sites work"
                  value={`${SITE_IDS.length}`}
                  onPress={() => openPage('sites')}
                />
              </Rows>
              {message && <Status>{message}</Status>}
              {problem && <Alert>{problem}</Alert>}
            </Part>
          )}
        </ScrollView>
      )}
    </Titled>
  )
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <Stack style={{ width: '100%', maxWidth: 640, alignSelf: 'center' }}>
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
  const search = useSearchOffer()
  return (
    <Part title="YouTube">
      <RowButton
        accessibilityRole="button"
        accessibilityLabel="Search YouTube"
        onPress={search ?? undefined}
      >
        <Icon name="search" />
        <Text isBold numberOfLines={2} style={{ flex: 1 }}>
          Search YouTube for “{words}”
        </Text>
      </RowButton>
      <Text size="small" tone="muted">
        {SEARCH_NOTE}
      </Text>
    </Part>
  )
}
