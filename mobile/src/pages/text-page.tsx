import * as Clipboard from 'expo-clipboard'
import { useMemo, useState } from 'react'
import { FlatList, View } from 'react-native'
import { showText, type ShownText } from '../features/app/text-store'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Heading, Text } from '../ui/text'

/** One long text at a time: a log or a licence. */
export function TextPage({ shown }: { shown: ShownText }) {
  const colours = useColours()
  const [isCopied, setIsCopied] = useState(false)
  // Android becomes slow when one piece of text is very long.
  const lines = useMemo(() => shown.text.split('\n'), [shown.text])
  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 6,
          borderBottomWidth: 1,
          borderBottomColor: colours.border,
        }}
      >
        <Heading style={{ flex: 1 }}>{shown.title}</Heading>
        <Button
          isSmall
          onPress={() => void Clipboard.setStringAsync(shown.text).then(() => setIsCopied(true))}
        >
          {isCopied ? 'Copied' : 'Copy all'}
        </Button>
        <Button isSmall onPress={() => showText(null)}>
          Close
        </Button>
      </View>
      <FlatList
        data={lines}
        keyExtractor={(_line, index) => `${index}`}
        initialNumToRender={60}
        contentContainerStyle={{ padding: 16 }}
        renderItem={({ item }) => (
          <Text selectable size="small">
            {item || ' '}
          </Text>
        )}
      />
    </View>
  )
}
