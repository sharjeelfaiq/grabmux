import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { BLOCK } from './rows/block'
import { Radio, RadioMark } from './choice'

interface ConnectedProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

/** Round where the group ends. The chosen one is round at both ends and has the opposite colour of the page. */
const PART =
  'relative flex min-h-10 shrink-0 cursor-pointer items-center justify-center rounded-(--corner) bg-muted px-3.5 font-semibold whitespace-nowrap [--corner:8px] first:rounded-l-[20px] last:rounded-r-[20px] hover:bg-muted-hover active:[--corner:4px]'
const CHOSEN =
  'bg-foreground text-background [--corner:20px] hover:bg-foreground active:[--corner:20px]'

/** More than so many are always rows below each other. */
const MOST = 5

interface LineProps {
  role: 'group' | 'radiogroup'
  label: string
  choices: readonly { label: string }[]
  /** How much of its line it may take. */
  className: string
  children: (isTight: boolean) => ReactNode
}

/** Buttons that touch each other. What does not fit on one line is a row for each. */
function Line({ role, label, choices, className, children }: LineProps) {
  const words = choices.map(({ label }) => label).join()
  const [sizes, setSizes] = useState({ words, room: 0, needs: 0 })
  const box = useRef<HTMLDivElement>(null)
  const isTight = choices.length > MOST || (sizes.words === words && sizes.room < sizes.needs)
  useLayoutEffect(() => {
    const measure = () => {
      const room = box.current!.clientWidth
      const { scrollWidth } = box.current!.firstElementChild!
      // A menu that is closed has no size. The rows do not say how wide the line would be.
      if (room === 0) return
      setSizes((before) => ({
        words,
        room,
        needs: isTight ? before.needs : scrollWidth > room + 1 ? scrollWidth : 0,
      }))
    }
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [words, isTight])
  return (
    <div ref={box} className={cn('max-w-120 min-w-0', className)}>
      <div role={role} aria-label={label} className={isTight ? BLOCK : 'flex gap-0.5'}>
        {children(isTight)}
      </div>
    </div>
  )
}

/** One of a few short choices, which the arrow keys can change. */
export function Connected<T>({ label, choices, chosen, onChange }: ConnectedProps<T>) {
  const name = useId()
  return (
    <Line role="radiogroup" label={label} choices={choices} className="w-full">
      {(isTight) =>
        choices.map(({ value, label }) => {
          const isChosen = value === chosen
          const choose = () => onChange(value)
          return isTight ? (
            <Radio key={label} name={name} isChosen={isChosen} onChoose={choose}>
              {label}
            </Radio>
          ) : (
            <label key={label} className={cn(PART, 'grow', isChosen && CHOSEN)}>
              <input
                type="radio"
                name={name}
                checked={isChosen}
                onChange={choose}
                className="inner absolute inset-0 size-full cursor-pointer opacity-0"
              />
              {label}
            </label>
          )
        })
      }
    </Line>
  )
}

/** The same for what of a list is shown. Each one is a button, and they are only as wide as their words. */
export const Filters = <T extends string>({
  label,
  choices,
  chosen,
  onChange,
}: ConnectedProps<T>) => (
  <Line role="group" label={label} choices={choices} className="grow">
    {(isTight) =>
      choices.map(({ value, label }) => {
        const isChosen = value === chosen
        return (
          <button
            key={value}
            type="button"
            aria-pressed={isChosen}
            onClick={() => onChange(value)}
            className={
              isTight
                ? 'flex min-h-12 w-full items-center gap-3 rounded-xs bg-muted px-4 hover:bg-muted-hover aria-pressed:bg-chosen'
                : cn(PART, isChosen && CHOSEN)
            }
          >
            {isTight && <RadioMark isChosen={isChosen} />}
            {label}
          </button>
        )
      })
    }
  </Line>
)
