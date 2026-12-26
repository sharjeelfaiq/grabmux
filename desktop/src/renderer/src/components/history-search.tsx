import type { HistorySearch } from '@shared/ui/history-list'
import { NativeSelect } from '@/components/ui/native-select'
import { TextField } from '@/components/ui/text-field'

/** Finds one of many saved videos. */
export function HistorySearchBar({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  return (
    <div role="search" className="flex flex-wrap gap-2">
      <TextField
        type="search"
        aria-label="Search saved videos"
        placeholder="Search by title"
        value={view.words}
        maxLength={200}
        onChange={({ target }) => change({ words: target.value })}
        className="h-9.5 flex-1 basis-60"
      />
      {places.length > 0 && (
        <NativeSelect
          aria-label="Site"
          value={view.place}
          onChange={({ target }) =>
            change({ place: places.find(({ value }) => value === target.value)!.value })
          }
        >
          {places.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      )}
      <NativeSelect
        aria-label="Order"
        value={view.order}
        onChange={({ target }) =>
          change({ order: orders.find(({ value }) => value === target.value)!.value })
        }
      >
        {orders.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </NativeSelect>
    </div>
  )
}
