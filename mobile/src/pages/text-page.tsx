import * as Clipboard from 'expo-clipboard'
import { useMemo, useState } from 'react'
import { FlatList, View } from 'react-native'
import { showText, type ShownText } from '../features/app/text-store'
import { Titled } from '../features/app/title-ground'
import { TitleLine } from '../features/app/top-bar'
import { Button } from '../ui/button'
import { Text } from '../ui/text'

/** One long text at a time: a log or a licence. */
export function TextPage({ shown }: { shown: ShownText }) {
  const [isCopied, setIsCopied] = useState(false)
  // Android becomes slow when one piece of text is very long.
  const lines = useMemo(() => shown.text.split('\n'), [shown.text])
  return (
    <View style={{ flex: 1 }}>
      <Titled
        title={
          <TitleLine title={shown.title} onBack={() => showText(null)}>
            <Button
              isSmall
              onPress={() =>
                void Clipboard.setStringAsync(shown.text).then(() => setIsCopied(true))
              }
            >
              {isCopied ? 'Copied' : 'Copy all'}
            </Button>
          </TitleLine>
        }
      >
        {(scrolling) => (
          <FlatList
            {...scrolling}
            data={lines}
            keyExtractor={(_line, index) => `${index}`}
            initialNumToRender={60}
            contentContainerStyle={{
              ...{ padding: 16, paddingTop: 8 },
              ...{ width: '100%', maxWidth: 712, alignSelf: 'center' },
            }}
            renderItem={({ item }) => (
              <Text selectable size="small">
                {item || ' '}
              </Text>
            )}
          />
        )}
      </Titled>
    </View>
  )
}
