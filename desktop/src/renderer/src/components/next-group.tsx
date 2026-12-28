import { useState } from 'react'
import type { QueueState } from '@shared/api'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { SHOWN_VIDEOS, useGroupRow, type GroupRow } from '@shared/ui/queue/queue-view'
import { NextRow } from '@/components/next-row'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { MenuButton, MenuNote, MoreMenu, StayingButton } from '@/components/ui/more-menu'
import { Moving } from '@/components/ui/moving'

interface NextGroupProps {
  row: GroupRow
  queue: QueueState
}

/** Videos of a playlist, which went to the queue together. */
export function NextGroup({ row, queue }: NextGroupProps) {
  const list = useGroupRow(row, queue)
  const { name, change } = list
  const move = useQueueStore((state) => state.changeGroup)
  const [shown, setShown] = useState(0)
  const isOpen = shown > 0
  const videos = row.videos.slice(0, shown)
  const main = list.isStarted ? 'Pause' : 'Start'
  return (
    <li aria-label={name} className="space-y-2">
      <div className="flex items-center gap-3.5">
        <SavedPicture videoId={list.picture} className="w-28 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 leading-5 font-semibold wrap-anywhere">{name}</p>
          <p className="text-sm text-muted-foreground">{list.counts}</p>
        </div>
        <MoreMenu title={name} className="-mr-2">
          {list.hasWaiting && (
            <>
              <StayingButton
                aria-label={`Move up: ${name}`}
                disabled={row.isFirst}
                run={() => move({ groupId: row.group.id, action: 'up' })}
              >
                Move up
              </StayingButton>
              <StayingButton
                aria-label={`Move down: ${name}`}
                disabled={row.isLast}
                run={() => move({ groupId: row.group.id, action: 'down' })}
              >
                Move down
              </StayingButton>
              <MenuButton aria-label={`Change quality: ${name}`} onClick={list.changeQuality}>
                Change quality
              </MenuButton>
            </>
          )}
          <MenuButton aria-label={`Remove all: ${name}`} onClick={() => change('remove')}>
            Remove all
          </MenuButton>
          <MenuNote>{list.about}</MenuNote>
        </MoreMenu>
      </div>
      <div className="-ml-2 flex flex-wrap items-center">
        {list.hasWaiting && (
          <Button
            variant="plain"
            aria-label={`${main}: ${name}`}
            onClick={() => change(list.isStarted ? 'pause' : 'start')}
          >
            {main}
          </Button>
        )}
        {list.retry && (
          <Button variant="plain" onClick={() => change('retry')}>
            {list.retry}
          </Button>
        )}
        <Button
          variant="plain"
          aria-expanded={isOpen}
          onClick={() => setShown(isOpen ? 0 : SHOWN_VIDEOS)}
        >
          {isOpen ? 'Hide the videos' : list.show}
        </Button>
      </div>
      {isOpen && (
        <Moving
          as="ol"
          order={videos.map(({ item }) => item.id).join()}
          aria-label={`Videos of ${name}`}
          className="unfolds space-y-4 border-l border-border pl-3.5"
        >
          {videos.map((video) => (
            <NextRow key={video.item.id} {...video} />
          ))}
        </Moving>
      )}
      {isOpen && row.videos.length > shown && (
        <Button variant="plain" className="-ml-2" onClick={() => setShown(shown + SHOWN_VIDEOS)}>
          Show more
        </Button>
      )}
    </li>
  )
}
