import type { ReactNode } from 'react'
import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/common/format-duration'
import { qualityName } from '@shared/facts/video/quality'
import { isStatus } from '@shared/facts/statuses/status'
import { linkTo } from '@shared/facts/sites/video-link'
import { COLLECTIONS, useCollectionStore } from '@shared/ui/saved/collection-store'
import { SELECT, useIsChoosing } from '@shared/ui/saved/choice-store'
import { useCopyStore } from '@shared/ui/saved/copy-store'
import { dateText } from '@shared/ui/common/date-text'
import { favouriteEntry, turnFavourite, useIsFavourite } from '@shared/ui/saved/favourites'
import {
  MISSING_FILE,
  savedFacts,
  shortFacts,
  useCopied,
  useFailedRow,
} from '@shared/ui/saved/history-list'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { FORGET_PLACE, forgetPlace, useWatchedPart } from '@shared/ui/saved/place-store'
import { RENAME } from '@shared/ui/files/name-choices'
import { useSendStore } from '@shared/ui/send/send-store'
import { sendName } from '@shared/ui/send/send-view'
import { useVideoStore } from '@shared/ui/video/video-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { canListen, LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { wayToOpen } from '@shared/ui/listen/listen-view'
import { canWatch, isPhoto } from '@shared/ui/watch/watch-store'
import { LogButtons } from '@/features/problems/failure-message'
import { Choosable, select } from './choosing'
import { FavouriteMark } from './favourite'
import { SavedFiles } from './saved-files'
import { SavedPicture, Tag } from '@/ui/picture'
import { Button } from '@/ui/button'
import { MenuButton, MoreMenu } from '@/ui/menus/more-menu'
import { dragOut } from './drag-out'
import { cn } from '@/lib/utils'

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
        <Tag className="bottom-2 left-2">{press.name}</Tag>
      )}
      {durationSeconds !== null && (
        <Tag className="right-2 bottom-2">{formatDuration(durationSeconds)}</Tag>
      )}
      {isFavourite && <FavouriteMark />}
      {watched && (
        <span
          data-watched
          style={{ width: `${watched.share * 100}%` }}
          className="absolute bottom-0 left-0 h-1 bg-primary"
        />
      )}
    </SavedPicture>
  )
  return (
    <li aria-posinset={at} aria-setsize={entries.length} className={cn('min-w-0', isLead && LEAD)}>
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

/** Everything that can be done with it besides opening it. */
function SavedMenu({ item }: { item: HistoryList[number] }) {
  const { open, remove, askToDelete, askForName } = useHistoryStore()
  const isFavourite = useIsFavourite(item.id)
  const isUnfinished = useWatchedPart(item) !== null
  const copyLink = useCopyStore((state) => state.copyLink)
  const { id, videoId, title, file, finishedAt, bytes } = item
  const isMissing = bytes === null
  const entry = (name: string, run: () => unknown) => (
    <MenuButton aria-label={`${name}: ${title}`} onClick={() => void run()}>
      {name}
    </MenuButton>
  )
  return (
    <MoreMenu
      title={title}
      note={
        <>
          {isMissing && <p className="text-destructive">{MISSING_FILE}</p>}
          <p>{savedFacts(item)}</p>
          <p>{dateText(finishedAt)}</p>
          <p>{file}</p>
        </>
      }
    >
      {entry(SELECT, () => select(`saved-${id}`))}
      {canWatch(item) && entry(LISTEN_ONLY, () => useListenStore.getState().open(item))}
      {isUnfinished && entry(FORGET_PLACE, () => forgetPlace(item))}
      {(canListen(item) || isPhoto(item)) && entry('Open in another app', () => open(item, 'open'))}
      {!isMissing && entry('Show in folder', () => open(item, 'show'))}
      {!isMissing && entry(sendName(), () => useSendStore.getState().show([id]))}
      {!isMissing && entry(RENAME, () => askForName(item))}
      {entry(favouriteEntry(isFavourite), () =>
        turnFavourite(id, (problem) => useHistoryStore.setState({ problem })),
      )}
      {entry(COLLECTIONS, () => useCollectionStore.getState().showFor([item]))}
      {!isStatus(videoId) && entry(READ_TEXT, () => showTextOf(item))}
      {/* A status that a phone has sent has no address. */}
      {!isStatus(videoId) &&
        entry('Download again', () => useVideoStore.getState().changeLink(linkTo(videoId), true))}
      {!isStatus(videoId) && entry('Copy link', () => copyLink(item))}
      {entry('Remove from list', () => remove([id]))}
      {!isMissing && entry('Delete file', () => askToDelete([item]))}
    </MoreMenu>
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
    <li aria-posinset={at} aria-setsize={entries.length} className="min-w-0">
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
            <MenuButton
              aria-label={`${SELECT}: ${title}`}
              onClick={() => select(`failed-${item.id}`)}
            >
              {SELECT}
            </MenuButton>
            <MenuButton aria-label={`Copy link: ${title}`} onClick={copyLink}>
              Copy link
            </MenuButton>
            <MenuButton aria-label={`Remove from list: ${title}`} onClick={remove}>
              Remove from list
            </MenuButton>
            {log && <LogButtons log={log} title={title} />}
          </MoreMenu>
        }
      >
        <p className="text-destructive">{reason}</p>
        <Button
          variant="plain"
          className="-ml-2"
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
    {/* With room for two lines of the title, so that all pictures stand in straight rows. */}
    <div className="min-h-15 min-w-0 flex-1 text-sm">
      <p className="about line-clamp-2 text-base leading-5 font-semibold wrap-anywhere">{title}</p>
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
