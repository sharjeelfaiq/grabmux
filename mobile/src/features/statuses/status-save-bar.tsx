import { View } from 'react-native'
import { hiddenTicks, useStatusStore } from './status-store'
import { DarkButton, DarkLine } from '../../ui/above/dark-line'
import { Alert, Text } from '../../ui/text'

/** Whether some are chosen, or were just saved. */
export const useHasStatusNews = (): boolean =>
  useStatusStore(({ ticked, note, problem }) => ticked.length > 0 || !!note || !!problem)

/** Appears with the first tick, and says afterwards what was saved. */
export function StatusSaveBar() {
  const status = useStatusStore()
  const { ticked, isSaving, note, problem, saveTicked } = status
  const hidden = hiddenTicks(status)
  const count = ticked.length
  return (
    <DarkLine>
      <View style={{ flex: 1, paddingVertical: 6 }}>
        {problem && <Alert tone="onChosen">{problem}</Alert>}
        {note && <Text tone="onChosen">{note}</Text>}
        {count > 0 && (
          <>
            <Text isBold tone="onChosen">
              {count} chosen{hidden > 0 && `, ${hidden} not in view`}
            </Text>
            <Text size="small" tone="onChosen">
              Ask the person who posted it before you share it.
            </Text>
          </>
        )}
      </View>
      {count > 0 && (
        <DarkButton
          accessibilityLabel={`Save ${count}`}
          disabled={isSaving}
          onPress={() => void saveTicked()}
        >
          {isSaving ? 'Saving...' : 'Save'}
        </DarkButton>
      )}
    </DarkLine>
  )
}
