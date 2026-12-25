import { removalText, showUndoFor, useUndoStore } from '@shared/ui/undo-store'
import { useEffect } from 'react'
import { AccessibilityInfo, View } from 'react-native'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'

const USUAL_MS = 10_000
/** A screen reader first reads the line, and then has to find the button. */
const WITH_SCREEN_READER_MS = 30_000

/** Says for some seconds what was removed, and brings it back. */
export function UndoBar() {
  const colours = useColours()
  const { removal, undo, hold, release } = useUndoStore()
  useEffect(() => {
    const setTime = async (hasReader: boolean) => {
      const usual = hasReader ? WITH_SCREEN_READER_MS : USUAL_MS
      // Android's own setting for people who need more time.
      const wanted = await AccessibilityInfo.getRecommendedTimeoutMillis(usual)
      showUndoFor(wanted || usual)
    }
    void AccessibilityInfo.isScreenReaderEnabled().then(setTime)
    const change = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      (hasReader) => void setTime(hasReader),
    )
    return () => change.remove()
  }, [])
  if (!removal) return null
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: colours.border,
        backgroundColor: colours.muted,
      }}
    >
      <Text style={{ flex: 1 }} numberOfLines={2}>
        {removalText(removal)}
      </Text>
      <Button onPress={() => void undo()} onFocus={hold} onBlur={release}>
        Undo
      </Button>
    </View>
  )
}
