import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useColours } from './colours'
import { Text } from './text'

interface WordTabsProps<T> {
  /** Names the group for screen readers. */
  label: string
  choices: readonly { value: T; label: string }[]
  chosen: T
  onChange: (value: T) => void
  /** Radio buttons in a question, and otherwise buttons that change what is below them. */
  role?: 'radio' | 'button'
  /** Stands at the right end. */
  end?: ReactNode
}

/** A few words, of which the chosen one has a yellow line. */
export function WordTabs<T>(props: WordTabsProps<T>) {
  const { label, choices, chosen, onChange, role = 'button', end } = props
  const colours = useColours()
  const [room, setRoom] = useState(0)
  const [length, setLength] = useState(0)
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Words that do not fit move under the finger, and not the page around them.
        nestedScrollEnabled={length > room}
        onLayout={({ nativeEvent }) => setRoom(Math.ceil(nativeEvent.layout.width))}
        onContentSizeChange={(width) => setLength(Math.floor(width))}
        accessibilityLabel={label}
        accessibilityRole={role === 'radio' ? 'radiogroup' : undefined}
        style={{ flexShrink: 1, flexGrow: 1 }}
        contentContainerStyle={{ gap: 2, paddingHorizontal: 16 }}
        keyboardShouldPersistTaps="handled"
      >
        {choices.map(({ value, label: word }, index) => {
          const isChosen = value === chosen
          return (
            <Pressable
              key={word}
              accessibilityRole={role}
              accessibilityState={role === 'radio' ? { checked: isChosen } : { selected: isChosen }}
              onPress={() => onChange(value)}
              style={{ minHeight: 48, justifyContent: 'center' }}
            >
              {({ pressed }) => {
                const inner = pressed ? 4 : 8
                const start = isChosen || index === 0 ? 20 : inner
                const end = isChosen || index === choices.length - 1 ? 20 : inner
                return (
                  <View
                    style={{
                      minHeight: 40,
                      paddingHorizontal: 18,
                      justifyContent: 'center',
                      borderTopLeftRadius: start,
                      borderBottomLeftRadius: start,
                      borderTopRightRadius: end,
                      borderBottomRightRadius: end,
                      backgroundColor: isChosen
                        ? colours.foreground
                        : pressed
                          ? colours['muted-hover']
                          : colours.muted,
                    }}
                  >
                    <Text isBold tone={isChosen ? 'onChosen' : 'normal'} style={{ fontSize: 15 }}>
                      {word}
                    </Text>
                  </View>
                )
              }}
            </Pressable>
          )
        })}
      </ScrollView>
      {end}
    </View>
  )
}
