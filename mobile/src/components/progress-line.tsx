import { View } from 'react-native'
import { useColours } from '../ui/colours'

/** Only a drawing. The words beside it say the same. */
export function ProgressLine({ percent, height }: { percent: number | null; height: number }) {
  const colours = useColours()
  return (
    <View
      style={{
        height,
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: 4,
        borderColor: colours.input,
        backgroundColor: colours.card,
      }}
    >
      <View
        style={{ height: '100%', width: `${percent ?? 0}%`, backgroundColor: colours.signal }}
      />
    </View>
  )
}
