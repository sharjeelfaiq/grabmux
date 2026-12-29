import type { ComponentProps, ReactNode } from 'react'
import { SavedPicture } from '@/ui/picture'
import { Icon } from '@/ui/icon'
import { TextMatches } from '@/features/text/text-matches'
import { wordsIn } from '@shared/facts/search/search'
import { useAppStore } from '@shared/ui/app/app-store'
import { shortFacts, useCollectionMatches, useMatches } from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { WHOLE_HISTORY, type SavedVideo } from '@shared/ui/saved/history-view'
import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'

/** So many saved videos are shown here. The others are one press away. */
const SHOWN = 4

/** For the words in the field: first what was saved, and then YouTube, which is asked only on a press. */
export function FoundBelow({ onDone }: { onDone: () => void }) {
  const { link, changeLink } = useVideoStore()
  const words = wordsIn(link) ?? ''
  const search = useSearchOffer()
  const found = useMatches(words)
  const inCollection = useCollectionMatches(words)
  const { show, changeView } = useHistoryStore()
  const openPart = useAppStore((state) => state.openPart)
  const videos = found.flatMap((entry) =>
    entry.kind === 'saved' && entry.item.bytes !== null ? entry.item : [],
  )
  const showSaved = (collection = WHOLE_HISTORY.collection) => {
    show('all')
    changeView({ ...WHOLE_HISTORY, collection, words })
    openPart('saved')
    changeLink('', true)
  }
  return (
    <div
      tabIndex={-1}
      className="appears absolute top-full left-0 mt-2 max-h-[calc(100vh-88px)] w-full min-w-86 overflow-auto rounded-lg border border-border bg-card p-1.5 outline-none"
    >
      <div role="menu" aria-label="Found for these words">
        {videos.length > 0 && (
          <ul role="group" aria-label="Saved videos with these words">
            {videos.slice(0, SHOWN).map((item) => (
              <li key={item.id} role="none">
                <FoundLine item={item} onDone={onDone}>
                  <SavedPicture
                    videoId={item.videoId}
                    saved={item.id}
                    className="w-18 shrink-0 rounded-md"
                  />
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block truncate font-semibold">{item.title}</span>
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {shortFacts(item)}
                    </span>
                  </span>
                </FoundLine>
              </li>
            ))}
          </ul>
        )}
        {inCollection && (
          <Line onClick={() => showSaved(inCollection.id)}>
            <Sign>
              <Icon name="saved" />
            </Sign>
            <span className="font-semibold wrap-anywhere">
              Show {inCollection.found.length} in {inCollection.name}
            </span>
          </Line>
        )}
        {found.length > 0 && (
          <Line onClick={() => showSaved()}>
            <Sign>
              <Icon name="saved" />
            </Sign>
            <span className="font-semibold">Show {found.length} in Saved</span>
          </Line>
        )}
        <TextMatches key={words} onDone={onDone} />
        <Line aria-label="Search YouTube" onClick={search ?? undefined}>
          <Sign>
            <Icon name="search" />
          </Sign>
          <span className="line-clamp-2 font-semibold wrap-anywhere">
            Search YouTube for “{words}”
          </span>
        </Line>
      </div>
      <p id="search-note" className="px-2 pt-1 pb-1.5 text-sm text-muted-foreground">
        {SEARCH_NOTE}
      </p>
    </div>
  )
}

interface FoundLineProps {
  item: SavedVideo
  onDone: () => void
  children: ReactNode
}

function FoundLine({ item, onDone, children }: FoundLineProps) {
  const { name, run } = wayToOpen(item)
  return (
    <Line
      aria-label={`${name}: ${item.title}`}
      onClick={() => {
        onDone()
        run()
      }}
    >
      {children}
    </Line>
  )
}

/** As wide as the pictures above it. */
const Sign = ({ children }: { children: ReactNode }) => (
  <span className="grid w-18 shrink-0 place-items-center">{children}</span>
)

const Line = (props: ComponentProps<'button'>) => (
  <button
    type="button"
    role="menuitem"
    className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-muted"
    {...props}
  />
)
