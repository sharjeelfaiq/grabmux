import { STATUS_FILTERS } from '@shared/ui/saved/history-list'
import { AccessibilityInfo, View } from 'react-native'
import { hasBothKinds, useStatusStore, wantedStatuses } from './status-store'
import { moveNext } from '../../ui/motion'
import { Chips } from '../../ui/chips'

/** All, Videos and Photos, as under Saved. With only one kind there is nothing to choose. */
export function StatusFilters({ onChosen }: { onChosen: () => void }) {
  const { found, kind, chooseKind } = useStatusStore()
  if (!hasBothKinds(found)) return null
  return (
    <View style={{ paddingHorizontal: 20 }}>
      <Chips
        label="Show"
        choices={STATUS_FILTERS}
        chosen={kind}
        onChange={(value) => {
          moveNext()
          chooseKind(value)
          onChosen()
          const { length } = wantedStatuses(useStatusStore.getState())
          // Nobody who cannot see the grid would notice that it has changed.
          AccessibilityInfo.announceForAccessibility(
            length === 1 ? '1 status is shown' : `${length} statuses are shown`,
          )
        }}
      />
    </View>
  )
}
