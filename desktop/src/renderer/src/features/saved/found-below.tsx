import type { ComponentProps, ReactNode } from 'react'
import { SavedPicture } from '@/ui/picture'
import { SMALL_PICTURE } from '@/ui/rows/video-parts'
import { Icon } from '@/ui/icon'
import { BelowMatches, TextMatches } from '@/features/text/text-matches'
import { wordsIn } from '@shared/facts/search/search'
import { useAppStore } from '@shared/ui/app/app-store'
import {
  shortFacts,
  useCollectionMatches,
  useCopied,
  useMatches,
} from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { WHOLE_HISTORY, type SavedVideo } from '@shared/ui/saved/history-view'
import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { hasMenu } from '@/ui/menus/right-click'
import { SavedMenu } from './saved-menu'
import { cn } from '@/lib/utils'
import { Title } from '@/ui/title'

/** So many saved videos are shown here. The others are one press away. */
const SHOWN = 4

/** What was saved, and searching at a site, are parted by a gap. */
const GROUP =
  'shrink-0 rounded-xs border border-border bg-card p-1.5 first:rounded-t-lg last:rounded-b-lg'

/** For the words in the field: first what was saved, and then YouTube, which is asked only on a press. */
export function FoundBelow({ className, onDone }: { className: string; onDone: () => void }) {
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
      role="menu"
      aria-label="Found for these words"
      className={cn(
        'appears absolute mt-2 flex max-h-[calc(100vh-72px)] slim:max-h-[calc(100vh-112px)] flex-col gap-0.5 overflow-auto outline-none',
        className,
      )}
    >
      <div role="group" aria-label="In Saved" className={cn(GROUP, 'empty:hidden')}>
        {videos.length > 0 && (
          <ul role="group" aria-label="Saved videos with these words">
            {videos.slice(0, SHOWN).map((item) => (
              <FoundLine key={item.id} item={item} onDone={onDone} />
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
        <BelowMatches key={`${words} below`} onDone={onDone} />
      </div>
      <div role="group" aria-label="Search" className={cn(GROUP, '[:empty+&]:rounded-t-lg')}>
        <Line aria-label="Search YouTube" onClick={search ?? undefined}>
          <Sign>
            <Icon name="search" />
          </Sign>
          <span className="line-clamp-2 font-semibold wrap-anywhere">
            Search YouTube for “{words}”
          </span>
        </Line>
        <p role="none" id="search-note" className="px-2 pt-1 pb-1.5 text-sm text-muted-foreground">
          {SEARCH_NOTE}
        </p>
      </div>
    </div>
  )
}

function FoundLine({ item, onDone }: { item: SavedVideo; onDone: () => void }) {
  const { name, run } = wayToOpen(item)
  const note = useCopied(item)
  return (
    <li role="none" {...hasMenu()}>
      <Line
        aria-label={`${name}: ${item.title}`}
        onClick={() => {
          onDone()
          run()
        }}
      >
        <SavedPicture videoId={item.videoId} saved={item.id} className={SMALL_PICTURE} />
        <span className="min-w-0 flex-1 leading-snug">
          <Title as="span" className="block truncate font-semibold">
            {item.title}
          </Title>
          <span className="block text-sm text-muted-foreground tabular-nums">
            {note ?? shortFacts(item)}
          </span>
        </span>
      </Line>
      <SavedMenu item={item} isInList={false} />
    </li>
  )
}

/** As wide as the pictures above it. */
const Sign = ({ children }: { children: ReactNode }) => (
  <span className="grid w-16 shrink-0 place-items-center">{children}</span>
)

const Line = (props: ComponentProps<'button'>) => (
  <button
    type="button"
    role="menuitem"
    className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-muted"
    {...props}
  />
)
