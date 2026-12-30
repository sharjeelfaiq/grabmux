import { useEffect, useId, useRef, useState } from 'react'
import {
  HOW_IT_WORKS,
  NOTHING_FOUND,
  SEARCH_EXAMPLE,
  useFunctionList,
  type FunctionRow,
  type Place,
} from '@shared/ui/guide/function-list'
import { WaysList } from '@/features/watch/ways-list'
import { Button } from '@/ui/button'
import { BLOCK, RowBox } from '@/ui/rows/block'
import { unfolding } from '@/ui/rows/line'
import { Alert } from '@/ui/notice'
import { Arrow, PRESSED_LINE } from '@/ui/line-button'
import { cn } from '@/lib/utils'
import { TextField } from '@/ui/text-field'

type GoTo = (place: Place) => void

/** Everything that Grabmux can do, in groups. Each line unfolds and says where the function is. */
export function FunctionList({ goTo }: { goTo: GoTo }) {
  const { words, type, groups } = useFunctionList('windows')
  return (
    <>
      <TextField
        type="search"
        aria-label="Search the functions"
        placeholder={SEARCH_EXAMPLE}
        value={words}
        onChange={({ target }) => type(target.value)}
        className="w-full"
      />
      {groups.length === 0 && (
        <p role="status" className="px-4 pb-2 text-muted-foreground">
          {NOTHING_FOUND}
        </p>
      )}
      {groups.map(({ title, rows }) => (
        <section key={title} aria-label={title}>
          <h2 className="px-4 pt-3 pb-2 text-sm font-semibold text-muted-foreground">{title}</h2>
          <ul className={BLOCK}>
            {rows.map((row) => (
              <FunctionLine key={row.id} row={row} goTo={goTo} />
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

const COLUMNS = 'px-4 md:grid md:grid-cols-[208px_1fr_18px] md:gap-x-4'

function FunctionLine({ row, goTo }: { row: FunctionRow; goTo: GoTo }) {
  const { name, text, isOpen, toggle } = row
  const id = useId()
  const line = useRef<HTMLLIElement>(null)
  const [wasOpen] = useState(isOpen)
  // A hint leads to one of them, which can be far down.
  useEffect(() => {
    if (wasOpen) line.current?.scrollIntoView({ block: 'center' })
  }, [wasOpen])
  return (
    <li ref={line} className={unfolding(isOpen)}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={toggle}
        className={cn(PRESSED_LINE, 'relative block py-2 pr-11 md:items-center md:pr-4', COLUMNS)}
      >
        <span className="block font-semibold">{name}</span>{' '}
        <span className="block text-muted-foreground">{text}</span>
        <span className="absolute inset-y-0 right-4 grid place-items-center md:static">
          <Arrow to="down" />
        </span>
      </button>
      {isOpen && (
        <div id={id} className="unfolds">
          <RowBox className={`pb-5 ${COLUMNS}`}>
            <Where row={row} goTo={goTo} />
          </RowBox>
        </div>
      )}
    </li>
  )
}

function Where({ row: { id, steps, where, place, open }, goTo }: { row: FunctionRow; goTo: GoTo }) {
  const [problem, setProblem] = useState<string | null>(null)
  const openGuide = async () => setProblem(await grabmux.openWebsite({ page: 'help' }))
  return (
    <div className="space-y-3 md:col-start-2">
      {steps ? (
        <ol className="list-decimal space-y-1.5 pl-5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : (
        <p>{where}</p>
      )}
      {id === 'watch' && <WaysList className="max-w-100" />}
      <div className="flex flex-wrap gap-2">
        {place && <Button onClick={() => goTo(place)}>{open}</Button>}
        <Button variant="plain" className="first:-ml-3" onClick={() => void openGuide()}>
          {HOW_IT_WORKS}
        </Button>
      </div>
      {problem && <Alert>{problem}</Alert>}
    </div>
  )
}
