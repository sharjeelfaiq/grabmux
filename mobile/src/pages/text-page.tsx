import * as Clipboard from 'expo-clipboard'
import { useMemo, useState } from 'react'
import { FlatList, View } from 'react-native'
import { showText, type ShownText } from '../store/text-store'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Wrap } from '../ui/layout'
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
          padding: 16,
          paddingBottom: 8,
          borderBottomWidth: 1,
          borderBottomColor: colours.border,
        }}
      >
        <Heading>{shown.title}</Heading>
        <Wrap style={{ marginLeft: -8 }}>
          <Button variant="link" onPress={() => showText(null)}>
            Close
          </Button>
          <Button
            variant="link"
            onPress={() => void Clipboard.setStringAsync(shown.text).then(() => setIsCopied(true))}
          >
            {isCopied ? 'Copied' : 'Copy all'}
          </Button>
        </Wrap>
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
