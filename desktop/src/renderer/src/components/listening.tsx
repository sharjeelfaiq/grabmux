import { SLEEPS, STEP_SECONDS, TURNS, useListenStore } from '@shared/ui/listen/listen-store'
import { useListening } from '@shared/ui/listen/listen-view'
import { SPEEDS } from '@shared/ui/watch/watch-store'
import { FavouriteButton } from '@/components/favourite'
import { SavedPicture } from '@/components/picture'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { Position } from '@/components/ui/position'
import { RadioChoices } from '@/components/ui/radio-choices'

/** What is being heard, below every page. */
export function ListenLine() {
  const heard = useListening()
  const { isPaused, turn, close, showLarge } = useListenStore()
  if (!heard || heard.isWatchPage) return null
  const { now, note } = heard
  return (
    <section
      aria-label="Listening"
      className="unfolds flex shrink-0 items-center gap-3 border-t border-border px-4 py-2 md:px-7"
    >
      <button
        type="button"
        aria-label={`Show player: ${now.title}`}
        onClick={() => showLarge(true)}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left hover:underline"
      >
        <SavedPicture videoId={now.item.videoId} className="w-16 shrink-0 rounded-md" />
        <span className="truncate font-semibold">{now.title}</span>
      </button>
      <p role="status" className="min-w-0 truncate text-sm text-muted-foreground empty:hidden">
        {note}
      </p>
      <IconButton
        name={isPaused ? 'play' : 'pause'}
        label={isPaused ? 'Play' : 'Pause'}
        onClick={turn}
      />
      <IconButton name="close" label="Stop listening" onClick={close} />
    </section>
  )
}

/** The large view of it, with everything that can be chosen. */
export function ListenPanel() {
  const isLarge = useListenStore((state) => state.isLarge)
  return isLarge && <Large />
}

function Large() {
  const heard = useListening()
  const store = useListenStore()
  const { at, isPaused, seconds, all, speed, sleep, show, step } = store
  if (!heard) return null
  const { now, note, turns, place, hasBefore, hasNext } = heard
  const close = () => store.showLarge(false)
  return (
    <Panel label="Listening" onClose={close}>
      <PanelTitle title={now.title} onClose={close} />
      <SavedPicture videoId={now.item.videoId} className="shrink-0" />
      <div className="flex items-center gap-4">
        <Position now={seconds} all={all} onSeek={store.seek} />
        <FavouriteButton
          id={now.item.id}
          onProblem={(note) => useListenStore.setState({ note })}
          className="rounded-full bg-tag text-tag-foreground hover:bg-tag"
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <IconButton
          name="before"
          label="The one before"
          disabled={!hasBefore}
          onClick={() => show(at - 1)}
          className="disabled:opacity-40"
        />
        <Button aria-label={`Back ${STEP_SECONDS} seconds`} onClick={() => step(-STEP_SECONDS)}>
          −{STEP_SECONDS} s
        </Button>
        <IconButton
          name={isPaused ? 'play' : 'pause'}
          label={isPaused ? 'Play' : 'Pause'}
          onClick={store.turn}
          className="size-14 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover"
        />
        <Button aria-label={`Forward ${STEP_SECONDS} seconds`} onClick={() => step(STEP_SECONDS)}>
          +{STEP_SECONDS} s
        </Button>
        <IconButton
          name="after"
          label="The next one"
          disabled={!hasNext}
          onClick={() => show(at + 1)}
          className="disabled:opacity-40"
        />
      </div>
      <p role="status" className="text-sm text-muted-foreground empty:hidden">
        {note}
      </p>
      <div className="space-y-1">
        <p aria-hidden className="text-sm text-muted-foreground">
          Speed
        </p>
        <RadioChoices label="Speed" choices={SPEEDS} chosen={speed} onChange={store.setSpeed} />
      </div>
      {turns && (
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground tabular-nums">Order, {place}</p>
          <RadioChoices label="Order" choices={TURNS} chosen={turns.chosen} onChange={store.mix} />
        </div>
      )}
      <div className="space-y-1">
        <p aria-hidden className="text-sm text-muted-foreground">
          Stop by itself
        </p>
        <RadioChoices
          label="Stop by itself"
          choices={SLEEPS}
          chosen={sleep}
          onChange={store.setSleep}
        />
      </div>
    </Panel>
  )
}
