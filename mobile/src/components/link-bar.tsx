import { SEARCH_NOTE, useSearchOffer } from '@shared/ui/search-store'
import { useVideoStore } from '@shared/ui/video-store'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { Button } from '../ui/button'
import { RADIUS, useColours } from '../ui/colours'
import { Alert, Text } from '../ui/text'

/** Typing adds one letter at a time. Anything much longer was pasted or suggested. */
const PASTED = 8

/** The place for a link, or for words to search, where a thumb reaches it. */
export function LinkBar() {
  const colours = useColours()
  const { link, state, changeLink, leaveLink, pasteLink, pasteSeveral } = useVideoStore()
  const search = useSearchOffer()
  const [isFocused, setIsFocused] = useState(false)
  const problem = state.status === 'rejected' ? state.message : undefined

  const onChange = (text: string) => {
    const isPasted = text.length - link.length >= PASTED
    // The field has one line, so it would join the links of a list into one.
    const lines = text.replace(/\s+(?=https?:\/\/)/g, '\n')
    if (isPasted && pasteSeveral(lines)) return
    changeLink(text.replace(/[\r\n]+/g, ' '), isPasted)
  }

  return (
    <View
      style={{
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: colours.border,
        backgroundColor: colours.background,
        alignItems: 'center',
      }}
    >
      {search && (
        <Text size="small" tone="muted" style={{ width: '100%', maxWidth: 720 }}>
          {SEARCH_NOTE}
        </Text>
      )}
      {problem && <Alert style={{ width: '100%', maxWidth: 720 }}>{problem}</Alert>}
      <View
        style={{
          width: '100%',
          maxWidth: 720,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          padding: 4,
          borderWidth: 2,
          borderRadius: RADIUS.large,
          borderColor: problem ? colours.destructive : isFocused ? colours.ring : colours.input,
          backgroundColor: colours.card,
        }}
      >
        <TextInput
          accessibilityLabel="Video link"
          accessibilityHint={problem}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect={false}
          spellCheck={false}
          // Words need a space bar, which the keyboard for addresses makes very small.
          inputMode="text"
          returnKeyType="go"
          maxLength={4000}
          placeholder="Paste a link or search"
          placeholderTextColor={colours['muted-foreground']}
          selectionColor={colours.ring}
          value={link}
          onChangeText={onChange}
          onSubmitEditing={search ?? (() => changeLink(link, true))}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            leaveLink()
          }}
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 48,
            paddingHorizontal: 12,
            color: colours.foreground,
            fontFamily: 'Figtree-Regular',
            fontSize: 17,
          }}
        />
        <Button variant="default" onPress={search ?? (() => void pasteLink())}>
          {search ? 'Search YouTube' : 'Paste'}
        </Button>
      </View>
    </View>
  )
}
