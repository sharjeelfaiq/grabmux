import type { ReactNode } from 'react'
import type { FailedList, HistoryList } from '@shared/api'
import { formatDuration } from '@shared/format-duration'
import { qualityName } from '@shared/quality'
import { linkTo } from '@shared/video-link'
import { useCopyStore } from '@shared/ui/copy-store'
import { dateText } from '@shared/ui/date-text'
import { MISSING_FILE, savedFacts, useCopied, useFailedRow } from '@shared/ui/history-list'
import { useHistoryStore } from '@shared/ui/history-store'
import { useVideoStore } from '@shared/ui/video-store'
import { LogButtons } from '@/components/failure-message'
import { SavedFiles } from '@/components/saved-files'
import { SavedPicture, Tag } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { MenuButton, MoreMenu } from '@/components/ui/more-menu'
import { dragOut } from '@/lib/drag-out'

/** Keeps the backslash of a drive, such as D:\. */
const folderOf = (file: string) => file.replace(/[^\\]+$/, '').replace(/(?<!:)\\$/, '')

/** A saved video. Its picture opens the file. */
export function SavedTile({ item }: { item: HistoryList[number] }) {
  const { open, remove, askToDelete } = useHistoryStore()
  const copyLink = useCopyStore((state) => state.copyLink)
  const note = useCopied(item)
  const { id, videoId, title, file, finishedAt, durationSeconds, bytes, files } = item
  const isMissing = bytes === null
  const picture = (
    <SavedPicture videoId={videoId} imageClassName={isMissing ? 'opacity-40 grayscale' : undefined}>
      {durationSeconds !== null && (
        <Tag className="right-2 bottom-2">{formatDuration(durationSeconds)}</Tag>
      )}
    </SavedPicture>
  )
  return (
    <li className="min-w-0">
      {isMissing ? (
        picture
      ) : (
        <button
          type="button"
          aria-label={`Open file: ${title}`}
          onClick={() => void open(item, 'open')}
          draggable
          onDragStart={(event) => void dragOut(event, item)}
          className="block w-full rounded-lg hover:outline-2 hover:outline-offset-2 hover:outline-input"
        >
          {picture}
        </button>
      )}
      <About
        title={title}
        facts={savedFacts(item)}
        time={finishedAt}
        menu={
          <MoreMenu title={title}>
            {!isMissing && (
              <MenuButton
                aria-label={`Show in folder: ${title}`}
                onClick={() => void open(item, 'show')}
              >
                Show in folder
              </MenuButton>
            )}
            <MenuButton
              aria-label={`Download again: ${title}`}
              onClick={() => useVideoStore.getState().changeLink(linkTo(videoId), true)}
            >
              Download again
            </MenuButton>
            <MenuButton aria-label={`Copy link: ${title}`} onClick={() => void copyLink(item)}>
              Copy link
            </MenuButton>
            <MenuButton aria-label={`Remove from list: ${title}`} onClick={() => void remove(id)}>
              Remove from list
            </MenuButton>
            {!isMissing && (
              <MenuButton aria-label={`Delete file: ${title}`} onClick={() => askToDelete(item)}>
                Delete file
              </MenuButton>
            )}
            {!isMissing && !files && (
              <p className="px-2 pt-1.5 text-[13px] text-muted-foreground">
                To share the file, drag its picture into another program.
              </p>
            )}
            <p
              title={file}
              className="px-2 pt-1.5 pb-1 text-[13px] wrap-anywhere text-muted-foreground"
            >
              {folderOf(file)}
            </p>
          </MoreMenu>
        }
      >
        {isMissing && <p className="text-sm text-destructive">{MISSING_FILE}</p>}
        {files && <SavedFiles item={{ ...item, files }} />}
        {note && <Copied>{note}</Copied>}
      </About>
    </li>
  )
}

/** A download that failed for good, with its reason. */
export function FailedTile({ item }: { item: FailedList[number] }) {
  const { reason, message, retry, copyLink, remove } = useFailedRow(item)
  const note = useCopied(item)
  const { title, log } = item
  return (
    <li className="min-w-0">
      <SavedPicture videoId={item.videoId} imageClassName="opacity-40 grayscale" />
      <About
        title={title}
        facts={qualityName(item.quality)}
        time={item.failedAt}
        menu={
          <MoreMenu title={title}>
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
        <p className="mt-1 text-sm text-destructive">{reason}</p>
        <p className="text-[13px] text-muted-foreground">{message}</p>
        <Button className="mt-2" aria-label={`Try again: ${title}`} onClick={retry}>
          Try again
        </Button>
        {note && <Copied>{note}</Copied>}
      </About>
    </li>
  )
}

interface AboutProps {
  title: string
  facts: string
  time: number
  menu: ReactNode
  children: ReactNode
}

function About({ title, facts, time, menu, children }: AboutProps) {
  return (
    <>
      <p className="mt-2.5 line-clamp-2 leading-5 font-semibold wrap-anywhere">{title}</p>
      <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{facts}</p>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">{dateText(time)}</p>
        {menu}
      </div>
      {children}
    </>
  )
}

const Copied = ({ children }: { children: ReactNode }) => (
  <p role="status" className="text-sm text-muted-foreground">
    {children}
  </p>
)
