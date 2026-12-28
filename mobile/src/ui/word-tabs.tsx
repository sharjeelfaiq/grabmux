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
        contentContainerStyle={{ gap: 24, paddingHorizontal: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        {choices.map(({ value, label: word }) => {
          const isChosen = value === chosen
          return (
            <Pressable
              key={word}
              accessibilityRole={role}
              accessibilityState={role === 'radio' ? { checked: isChosen } : { selected: isChosen }}
              onPress={() => onChange(value)}
              hitSlop={{ left: 8, right: 8 }}
              style={{ minHeight: 48, justifyContent: 'center' }}
            >
              {({ pressed }) => (
                <>
                  <Text isBold tone={isChosen || pressed ? 'normal' : 'muted'}>
                    {word}
                  </Text>
                  <View
                    style={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: 5,
                      height: 3,
                      borderRadius: 1.5,
                      backgroundColor: isChosen ? colours.primary : 'transparent',
                    }}
                  />
                </>
              )}
            </Pressable>
          )
        })}
      </ScrollView>
      {end}
    </View>
  )
}
