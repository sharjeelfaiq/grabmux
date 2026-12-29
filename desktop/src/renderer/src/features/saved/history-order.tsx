import { useId } from 'react'
import type { HistorySearch } from '@shared/ui/saved/history-list'
import { isWhole } from '@shared/ui/saved/history-view'
import { IconButton } from '@/ui/icon'
import { MenuBox, opensMenu } from '@/ui/menus/menu-box'

/** Which of many saved videos are shown, and in which order. */
export function OrderMenu({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  const id = useId()
  const isUsual = isWhole({ ...view, words: '' })
  const name = isUsual ? 'Order and site' : 'Order and site, changed'
  return (
    <div className="relative">
      <IconButton name="order" label={name} {...opensMenu(id)} />
      {!isUsual && (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 right-1 size-2.25 rounded-full bg-primary"
        />
      )}
      <MenuBox id={id} className="w-56">
        <div role="menu" aria-label={name} className="space-y-2">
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
      </MenuBox>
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
  return (
    <div role="group" aria-label={name}>
      <p aria-hidden className="px-2 pt-1 pb-0.5 text-sm font-semibold text-muted-foreground">
        {name}
      </p>
      {choices.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="menuitemradio"
          aria-checked={value === chosen}
          onClick={() => onChange(value)}
          className="group flex min-h-9 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-muted"
        >
          <span
            aria-hidden
            className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-input group-aria-checked:border-foreground"
          >
            <span className="size-2.5 rounded-full group-aria-checked:bg-foreground" />
          </span>
          {label}
        </button>
      ))}
    </div>
  )
}
