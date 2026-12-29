import type { ReactNode } from 'react'
import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { qualityName } from '@shared/facts/video/quality'
import { SELECT, useIsChoosing } from '@shared/ui/saved/choice-store'
import { dateText } from '@shared/ui/common/date-text'
import { useIsFavourite } from '@shared/ui/saved/favourites'
import { shortFacts, useCopied, useFailedRow } from '@shared/ui/saved/history-list'
import { useWatchedPart } from '@shared/ui/saved/place-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { LogButtons } from '@/features/problems/failure-message'
import { Choosable, select, useRowMenu } from './choosing'
import { FavouriteMark } from './favourite'
import { SavedFiles } from './saved-files'
import { SavedMenu } from './saved-menu'
import { SavedPicture, Tag } from '@/ui/picture'
import { Button } from '@/ui/button'
import { Icon } from '@/ui/icon'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { dragOut } from './drag-out'
import { cn } from '@/lib/utils'
import { Title } from '@/ui/title'

const PALE = 'opacity-40 grayscale'

/** As wide and as high as two beside each other, in a window with room for that. */
const LEAD =
  'flex flex-col min-[860px]:not-short:col-span-2 min-[860px]:not-short:row-span-2 min-[860px]:not-short:[&_.about]:text-lg'

interface SavedTileProps {
  item: HistoryList[number]
  /** The newest one, which gets more room. */
  isLead: boolean
  /** Its number among all, which a screen reader says. */
  at: number
  /** All that are shown, for choosing several. */
  entries: readonly { key: string }[]
}

/** A saved video. Its picture plays it, or opens a file of another kind. */
export function SavedTile({ item, at, isLead, entries }: SavedTileProps) {
  const isChoosing = useIsChoosing()
  const press = wayToOpen(item)
  const note = useCopied(item)
  const isFavourite = useIsFavourite(item.id)
  const watched = useWatchedPart(item)
  const { videoId, title, durationSeconds, bytes, files } = item
  const isMissing = bytes === null
  const picture = (
    <SavedPicture
      videoId={videoId}
      saved={item.id}
      className={isLead ? 'size-full' : undefined}
      imageClassName={isMissing ? PALE : undefined}
    >
      {isLead && press.isPlayed && !isChoosing && (
        <Tag className="bottom-2 left-2 flex items-center gap-1">
          <Icon name="play" className="size-3.5" />
          {press.name}
        </Tag>
      )}
      {durationSeconds !== null && (
        <Tag className="right-2 bottom-2">{formatDuration(durationSeconds)}</Tag>
      )}
      {isFavourite && <FavouriteMark />}
      {watched && (
        <span className="absolute inset-x-0 bottom-0 h-1 bg-tag">
          <span
            data-watched
            style={{ width: `${watched.share * 100}%` }}
            className="block h-full bg-primary"
          />
        </span>
      )}
    </SavedPicture>
  )
  return (
    <li
      {...useRowMenu(`saved-${item.id}`)}
      aria-posinset={at}
      aria-setsize={entries.length}
      className={cn('min-w-0', isLead && LEAD)}
    >
      <Choosable
        id={`saved-${item.id}`}
        title={title}
        entries={entries}
        open={isMissing ? null : press.run}
        aria-label={`${press.name}: ${title}${isFavourite ? ', favourite' : ''}${watched ? `, ${watched.text}` : ''}`}
        draggable={!isMissing}
        onDragStart={(event) => void dragOut(event, item)}
        className={isLead ? 'aspect-video grow' : undefined}
      >
        {picture}
      </Choosable>
      <About title={title} menu={<SavedMenu item={item} />}>
        <p className="text-muted-foreground tabular-nums">{shortFacts(item)}</p>
        {isMissing && <p className="text-destructive">Missing file</p>}
        {files && <SavedFiles item={{ ...item, files }} />}
        {note && <Copied>{note}</Copied>}
      </About>
    </li>
  )
}

/** A download that failed for good, with its reason. */
export function FailedTile({
  item,
  at,
  entries,
}: Pick<SavedTileProps, 'at' | 'entries'> & { item: FailedList[number] }) {
  const { reason, message, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  return (
    <li
      {...useRowMenu(`failed-${item.id}`)}
      aria-posinset={at}
      aria-setsize={entries.length}
      className="min-w-0"
    >
      <Choosable id={`failed-${item.id}`} title={title} entries={entries} open={null}>
        <SavedPicture videoId={item.videoId} imageClassName={PALE} />
      </Choosable>
      <About
        title={title}
        menu={
          <MoreMenu
            title={title}
            note={
              <>
                <p>{message}</p>
                <p>
                  {qualityName(item.quality)}, {dateText(item.failedAt)}
                </p>
              </>
            }
          >
            <MenuGroup name="Open and share">
              <MenuButton
                aria-label={`${SELECT}: ${title}`}
                onClick={() => select(`failed-${item.id}`)}
              >
                {SELECT}
              </MenuButton>
              <MenuButton aria-label={`Copy link: ${title}`} onClick={copyLink}>
                Copy link
              </MenuButton>
              {log && <LogButtons log={log} title={title} />}
            </MenuGroup>
            <MenuGroup name="Remove">
              <MenuButton aria-label={`Remove from list: ${title}`} onClick={remove}>
                Remove from list
              </MenuButton>
            </MenuGroup>
          </MoreMenu>
        }
      >
        <p className="text-destructive">{reason}</p>
        <Button
          variant="plain"
          className="-ml-3"
          aria-label={`Try again: ${title}`}
          onClick={retry}
        >
          Try again
        </Button>
        {note && <Copied>{note}</Copied>}
      </About>
    </li>
  )
}

interface AboutProps {
  title: string
  menu: ReactNode
  children: ReactNode
}

/** Below the picture: the title, one line of facts and the menu. */
const About = ({ title, menu, children }: AboutProps) => (
  // While several are chosen, nothing here belongs to one of them.
  <div className="group mt-2 flex items-start gap-1" inert={useIsChoosing()}>
    {/* With room for two high lines of the title, so that all pictures stand in straight rows. */}
    <div className="min-h-17 min-w-0 flex-1 text-sm">
      <Title className="about line-clamp-2 text-base leading-5 font-semibold wrap-anywhere">
        {title}
      </Title>
      {children}
    </div>
    <div className="-mt-1.5 -mr-2 group-inert:invisible">{menu}</div>
  </div>
)

const Copied = ({ children }: { children: ReactNode }) => (
  <p role="status" className="text-muted-foreground">
    {children}
  </p>
)
