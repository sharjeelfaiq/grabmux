import { useId, useState, type ReactNode } from 'react'
import { NO_FILTER, type ListOrder, type Period } from '@shared/list-filter'
import { isByDate } from '@shared/list-link'
import { isAlone } from '@shared/ui/extra-choices'
import { useListStore } from '@shared/ui/list-store'
import { useListTexts } from '@shared/ui/list-texts'
import { ORDERS, periodChoices } from '@shared/ui/list-view'
import { ListExtras, OnlyExtras } from '@/components/extra-picker'
import { FailureMessage } from '@/components/failure-message'
import { GeneralQuality } from '@/components/general-quality'
import { closePanel } from '@/components/panel-parts'
import { PresetBar } from '@/components/preset-bar'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { TextField } from '@/components/ui/text-field'
import { Tick } from '@/components/ui/tick'

/** How the videos of a list are saved, and which of them. What is seldom needed opens with a button. */
export function ListChoices() {
  const [isOpen, setIsOpen] = useState(false)
  const fields = useId()
  const list = useListStore()
  const { of, kept, tickAll, tickNew, tickFirst, changeFilter } = list
  const { view, savedBefore } = useListTexts()
  return (
    <>
      <PresetBar choices={list} isGeneral isOnlySound={list.isOnlySound} />
      {isAlone(list) ? (
        <OnlyExtras choices={list} isOnlySound={list.isOnlySound} />
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <GeneralQuality {...list} />
        </div>
      )}
      <ListExtras choices={list} isOnlySound={list.isOnlySound} />
      <div className="flex flex-wrap items-center gap-2">
        {isByDate(of) &&
          !kept &&
          [10, 50].map((count) => (
            <Button key={count} onClick={() => tickFirst(count)}>
              Newest {count}
            </Button>
          ))}
        {savedBefore && <Button onClick={tickNew}>New ones</Button>}
        <Button onClick={() => tickAll(true)}>All</Button>
        <Button onClick={() => tickAll(false)}>None</Button>
        <Button aria-expanded={isOpen} aria-controls={fields} onClick={() => setIsOpen(!isOpen)}>
          Filter and order
        </Button>
      </div>
      <div id={fields} className="contents">
        {isOpen && <Fields />}
      </div>
      {view.canClear && (
        <div className="flex flex-wrap items-center gap-3">
          {view.matching && (
            <p role="status" className="font-semibold">
              {view.matching}
            </p>
          )}
          <Button onClick={() => changeFilter(NO_FILTER)}>Clear filter</Button>
        </div>
      )}
      <Missing />
      {savedBefore && <p className="text-sm text-muted-foreground">{savedBefore}</p>}
    </>
  )
}

function Fields() {
  const { of, kept, entries, filter, changeFilter, isComplete, isNumbered, number } = useListStore()
  const { order, changeOrder } = useListStore()
  const { view, order: numbered } = useListTexts()
  return (
    <div className="unfolds space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Words in the title" className="col-span-2">
          <TextField
            value={filter.words}
            onChange={({ target }) => changeFilter({ words: target.value })}
          />
        </Field>
        <Field label="Shortest, in minutes">
          <TextField
            inputMode="decimal"
            value={filter.shortest}
            onChange={({ target }) => changeFilter({ shortest: target.value })}
          />
        </Field>
        <Field label="Longest, in minutes">
          <TextField
            inputMode="decimal"
            value={filter.longest}
            onChange={({ target }) => changeFilter({ longest: target.value })}
          />
        </Field>
        <Field label="Date">
          <NativeSelect
            value={filter.period}
            onChange={({ target }) => changeFilter({ period: target.value as Period })}
          >
            {periodChoices(entries, filter).map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Order">
          <NativeSelect
            value={order}
            // The places are known when the whole list is there.
            disabled={!isComplete}
            onChange={({ target }) => changeOrder(target.value as ListOrder)}
          >
            {ORDERS[of].map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      {view.problem && (
        <p role="alert" className="text-destructive">
          {view.problem}
        </p>
      )}
      {/* The numbers would begin again with each new video. */}
      {!kept && (
        <label className="flex cursor-pointer items-center gap-3">
          <Tick checked={isNumbered} onChange={number} />
          {numbered}
        </label>
      )}
      <Places />
    </div>
  )
}

/** Ticks the videos with these numbers. */
function Places() {
  const tickPlaces = useListStore((list) => list.tickPlaces)
  const [text, setText] = useState('')
  const [isWrong, setIsWrong] = useState(false)
  return (
    <form
      className="space-y-2"
      onSubmit={(event) => {
        event.preventDefault()
        setIsWrong(!tickPlaces(text))
      }}
    >
      <div className="flex items-end gap-2">
        <Field label="Only these numbers">
          <TextField
            placeholder="5 to 20"
            value={text}
            onChange={({ target }) => {
              setText(target.value)
              setIsWrong(false)
            }}
          />
        </Field>
        <Button type="submit" disabled={text.trim() === ''}>
          Tick these
        </Button>
      </div>
      {isWrong && (
        <p role="alert" className="text-destructive">
          Write the numbers like 5 to 20, or 1, 4, 9.
        </p>
      )}
    </form>
  )
}

interface FieldProps {
  label: string
  className?: string
  children: ReactNode
}

function Field({ label, className = '', children }: FieldProps) {
  return (
    <label className={`grid gap-1 ${className}`}>
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

/** What the list did not tell, and how to find it out. */
function Missing() {
  const { readMissing, stopReading, readProblem } = useListStore()
  const { missing, reading, notes } = useListTexts().view
  const readOn = () => void readMissing()
  return (
    <>
      {readProblem && (
        <FailureMessage
          failure={readProblem}
          onTryAgain={readOn}
          onReadAgain={readOn}
          onAnotherLink={closePanel}
        />
      )}
      {missing && !readProblem && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 basis-60">{missing.text}</p>
          <Button onClick={readOn}>{missing.button}</Button>
        </div>
      )}
      {reading && (
        <div className="flex items-center gap-3">
          <p role="status" className="flex-1">
            {reading}
          </p>
          <Button onClick={stopReading}>Stop</Button>
        </div>
      )}
      {notes.map((note) => (
        <p key={note} className="text-sm text-muted-foreground">
          {note}
        </p>
      ))}
    </>
  )
}
