import type { HistorySearch } from '@shared/ui/history-list'
import { Stack, Wrap } from '../ui/layout'
import { Select } from '../ui/select'
import { TextField } from '../ui/text-field'

/** Finds one of many saved videos. */
export function HistorySearchBar({ search }: { search: HistorySearch }) {
  const { view, places, orders, change } = search
  return (
    <Stack gap={8}>
      <TextField
        accessibilityLabel="Search saved videos"
        placeholder="Search by title"
        value={view.words}
        maxLength={200}
        onChangeText={(words) => change({ words })}
      />
      <Wrap>
        {places.length > 0 && (
          <Select
            label="Site"
            options={places}
            value={view.place}
            onChange={(place) => change({ place })}
          />
        )}
        <Select
          label="Order"
          options={orders}
          value={view.order}
          onChange={(order) => change({ order })}
        />
      </Wrap>
    </Stack>
  )
}
