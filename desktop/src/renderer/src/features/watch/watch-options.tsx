import { useEffect, useId, useRef, useState } from 'react'
import { useHistoryStore } from '@shared/ui/saved/history-store'
import { LISTEN_ONLY, useListenStore } from '@shared/ui/listen/listen-store'
import { READ_TEXT, showTextOf } from '@shared/ui/text/video-text-store'
import { isStatus } from '@shared/facts/statuses/status'
import { AFTER, SPEEDS, useWatchStore, type Watched } from '@shared/ui/watch/watch-store'
import { KEYS_AND_MOUSE } from '@shared/ui/watch/watch-ways'
import { Button } from '@/ui/button'
import { IconButton } from '@/ui/icon'
import { RadioChoices } from '@/ui/radio-choices'

interface WatchOptionsProps {
  now: Watched
  seconds: number
  className: string
}

const ENTRY =
  'block w-full px-2 text-left font-semibold no-underline hover:bg-muted hover:text-foreground'

/** Everything that is seldom needed while watching. A right click opens it too. */
export function WatchOptions({ now, seconds, className }: WatchOptionsProps) {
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
      className={ENTRY}
    >
      {name}
    </Button>
  )
  return (
    <>
      <IconButton name="more" label="Options" popoverTarget={id} className={className} />
      <div
        ref={menu}
        id={id}
        role="group"
        aria-label="Options"
        popover="auto"
        onToggle={({ newState }) => change({ areOptionsOpen: newState === 'open' })}
        className="menu m-0 mb-1 max-h-[calc(100%-0.5rem)] w-80 overflow-auto space-y-3 rounded-lg border border-border bg-card p-3 text-foreground [app-region:no-drag] [position-area:block-start_span-inline-start]"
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
          {isVideo && !isStatus(now.item.videoId) && entry(READ_TEXT, () => showTextOf(now.item))}
          {isVideo &&
            entry('Only the video', () =>
              change({ isBare: true, note: 'A right click brings the buttons back.' }),
            )}
          {entry('Open in another app', () => void openElsewhere('open'))}
          {entry('Delete file', () => askToDelete(now.item))}
          {isVideo && <Ways />}
        </div>
      </div>
    </>
  )
}

/** The keys and the clicks that no button shows. */
function Ways() {
  const [isOpen, setIsOpen] = useState(false)
  const id = useId()
  const { name, ways } = KEYS_AND_MOUSE
  return (
    <>
      <Button
        variant="link"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen(!isOpen)}
        className={ENTRY}
      >
        {name}
      </Button>
      {isOpen && (
        <dl id={id} aria-label={name} className="unfolds space-y-1.5 px-2 pt-1 pb-2 text-sm">
          {ways.map(({ how, does }) => (
            <div key={how} className="flex justify-between gap-4">
              <dt>{how}</dt>
              <dd className="text-right text-muted-foreground">{does}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
