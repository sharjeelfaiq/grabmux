import type { ReactNode } from 'react'
import { View } from 'react-native'
import { ON_PICTURE, TAG, useColours } from '../colours'

/** At both sides of what is in a sheet. */
export const SHEET_PADDING = 20

/** Shows that the sheet can be pulled down. Its button does the same for a screen reader. */
export function PullLine({ isOnPicture }: { isOnPicture?: boolean }) {
  const colours = useColours()
  return (
    <View
      testID="pull"
      importantForAccessibility="no"
      pointerEvents="none"
      style={{
        ...{ alignSelf: 'center', marginTop: 16, marginBottom: 4 },
        ...{ width: 32, height: 4, borderRadius: 2, backgroundColor: colours.input },
        ...(isOnPicture && LINE_ON_PICTURE),
      }}
    />
  )
}
/** White with a dark edge around it, so that it is seen on every picture. */
const LINE_ON_PICTURE = {
  ...({ position: 'absolute', top: -1 } as const),
  ...{ width: 34, height: 6, borderRadius: 3 },
  ...{ borderWidth: 1, borderColor: TAG, backgroundColor: ON_PICTURE },
}

/** Goes to the edges of the sheet and has the line for pulling on it. */
export const TopPicture = ({ children }: { children: ReactNode }) => (
  <View style={{ marginHorizontal: -SHEET_PADDING }}>
    {children}
    <PullLine isOnPicture />
  </View>
)
