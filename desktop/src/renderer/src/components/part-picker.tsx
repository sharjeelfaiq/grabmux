import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { EXACT_NOTE, ONLY_WHOLE_NOTE, partChoices } from '@shared/ui/part-choices'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { TextField } from '@/components/ui/text-field'
import { Tick } from '@/components/ui/tick'

interface PartPickerProps {
  video: Video
  choices: Choices
  /** Several parts become several files, which one download in the queue cannot be. */
  hasSeveral: boolean
}

type Part = ReturnType<typeof partChoices>

/** The step where the user chooses what to save of a video. */
export function PartPicker({ video, choices, hasSeveral }: PartPickerProps) {
  const { pieces, range, chapters, end, add, exact, problem, note } = partChoices(
    video,
    choices,
    hasSeveral,
  )
  return (
    <>
      {range && <Range range={range} />}
      {pieces.map((piece, index) => (
        <fieldset key={index} className="space-y-2">
          {(piece.name ?? piece.remove) && (
            <div className="flex items-center justify-between gap-3">
              <legend className="contents">
                <span className="min-w-0 font-semibold wrap-anywhere">{piece.name}</span>
              </legend>
              {piece.remove && (
                <Button aria-label={`Remove part ${index + 1}`} onClick={piece.remove}>
                  Remove
                </Button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Time
              name="Start"
              suffix={piece.suffix}
              value={piece.start}
              placeholder="0:00"
              onChange={piece.changeStart}
            />
            <Time
              name="End"
              suffix={piece.suffix}
              value={piece.end}
              placeholder={end}
              onChange={piece.changeEnd}
            />
          </div>
        </fieldset>
      ))}
      {problem ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">{note}</p>
      )}
      {add && (
        <Button className="justify-self-start" onClick={add}>
          Add another part
        </Button>
      )}
      {chapters.length > 0 && <Chapters chapters={chapters} />}
      {exact && (
        <div className="flex items-center justify-between gap-4 border-y border-border py-3">
          <div>
            <p className="font-semibold">Cut to the exact second</p>
            <p className="text-sm text-muted-foreground">{EXACT_NOTE}</p>
          </div>
          <Switch label="Cut to the exact second" isOn={exact.isOn} onChange={exact.choose} />
        </div>
      )}
      {video.isOnlyWhole && <p role="status">{ONLY_WHOLE_NOTE}</p>}
    </>
  )
}

interface TimeProps {
  name: string
  suffix: string
  value: string
  placeholder: string
  onChange: (text: string) => void
}

const Time = ({ name, suffix, value, placeholder, onChange }: TimeProps) => (
  <label className="grid gap-1">
    <span className="text-sm text-muted-foreground">{name}</span>
    <TextField
      aria-label={`${name}${suffix}`}
      className="h-11 font-semibold tabular-nums"
      value={value}
      placeholder={placeholder}
      onChange={({ target }) => onChange(target.value)}
    />
  </label>
)

const THUMB =
  'pointer-events-none absolute inset-x-0 top-0 h-11 w-full appearance-none bg-transparent [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-11 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-sm [&::-webkit-slider-thumb]:bg-foreground'

/** The whole video as a bar with the chosen part in it. */
function Range({ range }: { range: NonNullable<Part['range']> }) {
  const { from, to, seconds, moveStart, moveEnd } = range
  const share = (time: number) => `${(time / seconds) * 100}%`
  return (
    <div className="relative h-11 rounded-md bg-muted">
      <div
        aria-hidden
        className="absolute inset-y-0 rounded-sm bg-primary"
        style={{ left: share(from), right: share(seconds - to) }}
      />
      {(
        [
          ['Drag the start', from, moveStart],
          ['Drag the end', to, moveEnd],
        ] as const
      ).map(([label, value, move]) => (
        <input
          key={label}
          type="range"
          aria-label={label}
          min={0}
          max={seconds}
          value={value}
          onChange={({ target }) => move(Number(target.value))}
          className={THUMB}
        />
      ))}
    </div>
  )
}

const Chapters = ({ chapters }: Pick<Part, 'chapters'>) => (
  <ul aria-label="Chapters" className="divide-y divide-border border-y border-border">
    {chapters.map(({ key, title, times, isChosen, toggle }) => (
      <li key={key}>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
          <Tick checked={isChosen} onChange={toggle} />
          <span className="min-w-0 flex-1 wrap-anywhere">{title}</span>{' '}
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{times}</span>
        </label>
      </li>
    ))}
  </ul>
)
