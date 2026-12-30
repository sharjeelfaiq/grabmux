import { useState } from 'react'
import type { QueueState } from '@shared/api'
import { canMove, keyOf } from '@shared/ui/queue/order'
import { SHOWN_VIDEOS, useGroupRow, type GroupRow } from '@shared/ui/queue/queue-view'
import { NextRow, StateWords } from './next-row'
import { VideoParts } from '@/ui/rows/video-parts'
import { Button } from '@/ui/button'
import { MenuButton, MenuGroup, MoreMenu } from '@/ui/menus/more-menu'
import { hasMenu } from '@/ui/menus/right-click'
import { Moving } from '@/ui/moving'
import { cn } from '@/lib/utils'
import { DragSign, MOVABLE, MoveButtons, useReorder, type RowPlace } from './reorder'

interface NextGroupProps {
  row: GroupRow
  queue: QueueState
  place: RowPlace
}

/** Videos of a playlist, which went to the queue together. */
export function NextGroup({ row, queue, place }: NextGroupProps) {
  const list = useGroupRow(row, queue)
  const { name, change } = list
  const [shown, setShown] = useState(0)
  const isOpen = shown > 0
  const { rows: videos, list: inside, place: spot } = useReorder(row.videos, shown)
  const main = list.isStarted ? 'Pause' : 'Start'
  return (
    <li aria-label={name} className={cn('space-y-2', MOVABLE)} {...place} {...hasMenu()}>
      <div className="group/move flex items-center gap-3">
        <VideoParts
          isInQueue
          videoId={list.picture}
          isPale={row.word === 'Paused'}
          title={name}
          facts={
            <>
              {row.word && <StateWords word={row.word} />}
              {list.counts}
            </>
          }
        />
        <DragSign row={row} />
        <MoreMenu title={name} className="-mr-2" note={list.about}>
          <MenuGroup name="Change">
            {canMove(row) && <MoveButtons row={row} title={name} />}
            {list.hasWaiting && (
              <MenuButton aria-label={`Change quality: ${name}`} onClick={list.changeQuality}>
                Change quality
              </MenuButton>
            )}
          </MenuGroup>
          <MenuGroup name="Remove">
            <MenuButton aria-label={`Remove all: ${name}`} onClick={() => change('remove')}>
              Remove all
            </MenuButton>
          </MenuGroup>
        </MoreMenu>
      </div>
      <div className="-ml-3 flex flex-wrap items-center">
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
          {...inside}
          aria-label={`Videos of ${name}`}
          className="relative unfolds space-y-4 border-l border-border pl-3.5"
        >
          {videos.map((video) => (
            <NextRow key={keyOf(video)} row={video} place={spot(video)} />
          ))}
        </Moving>
      )}
      {isOpen && row.videos.length > shown && (
        <Button variant="plain" className="-ml-3" onClick={() => setShown(shown + SHOWN_VIDEOS)}>
          Show more
        </Button>
      )}
    </li>
  )
}
