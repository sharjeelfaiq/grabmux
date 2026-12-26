import { useState } from 'react'
import type { QueueState } from '@shared/api'
import { SHOWN_VIDEOS, useGroupRow, type GroupRow } from '@shared/ui/queue-view'
import { NextRow } from '@/components/next-row'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { MenuButton, MoreMenu } from '@/components/ui/more-menu'
import { Moving } from '@/components/ui/moving'

interface NextGroupProps {
  row: GroupRow
  queue: QueueState
  isChanging: boolean
}

/** Videos of a playlist, which went to the queue together. */
export function NextGroup({ row, queue, isChanging }: NextGroupProps) {
  const list = useGroupRow(row, queue)
  const { name, change } = list
  const [shown, setShown] = useState(0)
  const isOpen = shown > 0
  const videos = row.videos.slice(0, shown)
  const main = list.isStarted ? 'Pause' : 'Start'
  return (
    <li aria-label={name} className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <SavedPicture videoId={list.picture} className="w-28 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1 basis-40">
          <p className="line-clamp-2 leading-5 font-semibold wrap-anywhere">{name}</p>
          <p className="text-sm text-muted-foreground">{list.about}</p>
          <p className="text-sm">{list.counts}</p>
        </div>
        <div className="flex gap-2">
          {list.hasWaiting && (
            <Button
              aria-label={`${main}: ${name}`}
              onClick={() => change(list.isStarted ? 'pause' : 'start')}
            >
              {main}
            </Button>
          )}
          <MoreMenu title={name}>
            {list.hasWaiting && (
              <MenuButton aria-label={`Change quality: ${name}`} onClick={list.changeQuality}>
                Change quality
              </MenuButton>
            )}
            <MenuButton aria-label={`Remove all: ${name}`} onClick={() => change('remove')}>
              Remove all
            </MenuButton>
          </MoreMenu>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {isChanging && list.hasWaiting && (
          <>
            <Button
              aria-label={`Move up: ${name}`}
              disabled={row.isFirst}
              onClick={() => change('up')}
            >
              Move up
            </Button>
            <Button
              aria-label={`Move down: ${name}`}
              disabled={row.isLast}
              onClick={() => change('down')}
            >
              Move down
            </Button>
          </>
        )}
        {list.retry && <Button onClick={() => change('retry')}>{list.retry}</Button>}
        <Button aria-expanded={isOpen} onClick={() => setShown(isOpen ? 0 : SHOWN_VIDEOS)}>
          {isOpen ? 'Hide the videos' : list.show}
        </Button>
      </div>
      {isOpen && (
        <Moving
          as="ol"
          order={`${videos.map(({ item }) => item.id).join()} ${isChanging}`}
          aria-label={`Videos of ${name}`}
          className="unfolds space-y-3.5 border-l border-border pl-3.5"
        >
          {videos.map((video) => (
            <NextRow key={video.item.id} isChanging={isChanging} {...video} />
          ))}
        </Moving>
      )}
      {isOpen && row.videos.length > shown && (
        <Button onClick={() => setShown(shown + SHOWN_VIDEOS)}>Show more</Button>
      )}
    </li>
  )
}
