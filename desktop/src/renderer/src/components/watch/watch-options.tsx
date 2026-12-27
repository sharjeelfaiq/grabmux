import { useEffect, useId, useRef } from 'react'
import { COLLECTIONS, useCollectionStore } from '@shared/ui/collection-store'
import { useHistoryStore } from '@shared/ui/history-store'
import { LISTEN_ONLY, useListenStore } from '@shared/ui/listen-store'
import { READ_TEXT, showTextOf } from '@shared/ui/video-text-store'
import { isStatus } from '@shared/status'
import { AFTER, SPEEDS, useWatchStore, type Watched } from '@shared/ui/watch-store'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon'
import { RadioChoices } from '@/components/ui/radio-choices'

/** Everything that is seldom needed while watching. A right click opens it too. */
export function WatchOptions({ now, seconds }: { now: Watched; seconds: number }) {
  const id = useId()
  const menu = useRef<HTMLDivElement>(null)
  const { speed, after, areOptionsOpen, change, openElsewhere } = useWatchStore()
  const isVideo = now.kind === 'video'
  const askToDelete = useHistoryStore((state) => state.askToDelete)
  const listen = useListenStore((state) => state.open)
  useEffect(() => {
    if (areOptionsOpen) menu.current?.showPopover()
    else menu.current?.hidePopover()
  }, [areOptionsOpen])
  const entry = (name: string, run: () => void) => (
    <Button
      variant="link"
      onClick={() => {
        change({ areOptionsOpen: false })
        run()
      }}
      className="block w-full px-2 text-left font-semibold no-underline hover:bg-muted hover:text-foreground"
    >
      {name}
    </Button>
  )
  return (
    <>
      <IconButton name="more" label="Options" popoverTarget={id} />
      <div
        ref={menu}
        id={id}
        role="group"
        aria-label="Options"
        popover="auto"
        onToggle={({ newState }) => change({ areOptionsOpen: newState === 'open' })}
        className="menu m-0 mt-1 max-h-screen w-80 overflow-auto space-y-3 rounded-lg border border-border bg-card p-3 text-foreground [app-region:no-drag] [position-area:block-end_span-inline-start]"
      >
        {isVideo && (
          <>
            <div className="space-y-1">
              <p aria-hidden className="text-sm text-muted-foreground">
                Speed
              </p>
              <RadioChoices
                label="Speed"
                choices={SPEEDS}
                chosen={speed}
                onChange={(speed) => change({ speed })}
              />
            </div>
            <div className="space-y-1">
              <p aria-hidden className="text-sm text-muted-foreground">
                After the video
              </p>
              <RadioChoices
                label="After the video"
                choices={AFTER}
                chosen={after}
                onChange={(after) => change({ after })}
              />
            </div>
          </>
        )}
        <div className="-mx-1.5">
          {isVideo && entry(LISTEN_ONLY, () => listen(now.item, seconds, now.index))}
          {entry(COLLECTIONS, () => useCollectionStore.getState().showFor(now.item))}
          {isVideo && !isStatus(now.item.videoId) && entry(READ_TEXT, () => showTextOf(now.item))}
          {entry('Show in folder', () => void openElsewhere('show'))}
          {isVideo &&
            entry('Only the video', () =>
              change({ isBare: true, note: 'A right click brings the buttons back.' }),
            )}
          {entry('Open in another app', () => void openElsewhere('open'))}
          {entry('Delete file', () => askToDelete(now.item))}
        </div>
      </div>
    </>
  )
}
