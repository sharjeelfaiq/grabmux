import { useId } from 'react'
import type { HistorySearch } from '@shared/ui/saved/history-list'
import { isWhole } from '@shared/ui/saved/history-view'
import { RadioMark } from '@/ui/choice'
import { IconButton } from '@/ui/icon'
import { MENU_PART, MenuBox, opensMenu } from '@/ui/menus/menu-box'

/** Which of many saved videos are shown, and in which order. */
export function OrderMenu({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  const id = useId()
  const isUsual = isWhole({ ...view, words: '' })
  const name = isUsual ? 'Order and site' : 'Order and site, changed'
  return (
    <>
      <IconButton
        name="order"
        label={name}
        {...opensMenu(id)}
        className={isUsual ? undefined : 'bg-chosen'}
      />
      <MenuBox id={id} className="w-56">
        <div role="menu" aria-label={name} className="space-y-1">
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
    </>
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
    <div role="group" aria-label={name} className={MENU_PART}>
      <p aria-hidden className="px-3 pt-2 pb-1 text-sm font-semibold text-muted-foreground">
        {name}
      </p>
      {choices.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          role="menuitemradio"
          aria-checked={value === chosen}
          onClick={() => onChange(value)}
          className="flex min-h-9 w-full items-center gap-3 rounded-xs px-3 text-left hover:bg-muted aria-checked:bg-chosen"
        >
          <RadioMark isChosen={value === chosen} />
          {label}
        </button>
      ))}
    </div>
  )
}
