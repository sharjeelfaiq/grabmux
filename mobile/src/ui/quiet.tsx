import { View, type DimensionValue } from 'react-native'
import { useRaised } from './colours'
import { Text } from './text'

interface QuietWordsProps {
  /** Without room for it, they are narrower. */
  width: DimensionValue
  isSmall?: boolean
}

/** The place of words that are not known yet. As high as a line of them, also with large text. */
export function QuietWords({ width, isSmall }: QuietWordsProps) {
  return (
    <View aria-hidden style={{ width, maxWidth: '100%', flexShrink: 1 }}>
      <Text size={isSmall ? 'small' : 'normal'}> </Text>
      <View
        style={{
          ...{ position: 'absolute', top: '22%', bottom: '22%', width: '100%' },
          ...{ borderRadius: 6, backgroundColor: useRaised() },
        }}
      />
    </View>
  )
}
