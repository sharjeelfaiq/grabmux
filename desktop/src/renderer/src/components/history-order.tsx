import { useId } from 'react'
import type { HistorySearch } from '@shared/ui/saved/history-list'
import { isWhole } from '@shared/ui/saved/history-view'
import { IconButton } from '@/components/ui/icon'
import { Radio } from '@/components/ui/radio'

/** Which of many saved videos are shown, and in which order. */
export function OrderMenu({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  const id = useId()
  const isUsual = isWhole({ ...view, words: '' })
  return (
    <div className="relative -mr-2">
      <IconButton
        name="order"
        label={isUsual ? 'Order and site' : 'Order and site, changed'}
        popoverTarget={id}
      />
      {!isUsual && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 right-1 size-2.25 rounded-full bg-primary"
        />
      )}
      <div
        id={id}
        popover="auto"
        className="menu m-0 mt-1 w-56 space-y-2 rounded-lg border border-border bg-card p-1.5 text-foreground [app-region:no-drag] [position-area:block-end_span-inline-start]"
      >
        <Choices
          name="Order"
          choices={orders}
          chosen={view.order}
          onChange={(order) => change({ order })}
        />
        {places.length > 0 && (
          <Choices
            name="Site"
            choices={places}
            chosen={view.place}
            onChange={(place) => change({ place })}
          />
        )}
      </div>
    </div>
  )
}

interface ChoicesProps<T> {
  name: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
}

function Choices<T extends string>({ name, choices, chosen, onChange }: ChoicesProps<T>) {
  const group = useId()
  return (
    <fieldset>
      <legend className="px-2 pt-1 pb-0.5 text-sm font-semibold text-muted-foreground">
        {name}
      </legend>
      {choices.map(({ value, label }) => (
        <Radio
          key={value}
          name={group}
          isChosen={value === chosen}
          onChoose={() => onChange(value)}
          className="min-h-9 rounded-md px-2 hover:bg-muted"
        >
          {label}
        </Radio>
      ))}
    </fieldset>
  )
}
