import { useVideoStore } from '@shared/ui/video-store'
import { useIsCopiedLink } from '@shared/ui/copied-link'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useColours } from '../ui/colours'
import { Button } from '../ui/button'
import { Alert, Text } from '../ui/text'

/** Typing adds one letter at a time. Anything much longer was pasted or suggested. */
const PASTED = 8

/** Large on the start page. The field itself stays the same one, so it keeps the focus. */
export function LinkField({ isLarge }: { isLarge: boolean }) {
  const colours = useColours()
  const { link, state, changeLink, leaveLink, pasteLink, pasteSeveral } = useVideoStore()
  const isCopied = useIsCopiedLink()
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
    <View style={{ gap: 8 }}>
      <View style={isLarge ? { gap: 8 } : { flexDirection: 'row', gap: 8 }}>
        <TextInput
          accessibilityLabel="YouTube link"
          accessibilityHint={problem}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect={false}
          spellCheck={false}
          inputMode="url"
          returnKeyType="go"
          maxLength={4000}
          placeholder="https://www.youtube.com/watch?v="
          placeholderTextColor={colours['muted-foreground']}
          selectionColor={colours.ring}
          value={link}
          onChangeText={onChange}
          onSubmitEditing={() => changeLink(link, true)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            leaveLink()
          }}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            minHeight: isLarge ? 56 : 48,
            paddingHorizontal: 14,
            borderWidth: isFocused ? 2 : 1,
            margin: isFocused ? -1 : 0,
            borderRadius: 4,
            borderColor: problem ? colours.destructive : isFocused ? colours.ring : colours.input,
            backgroundColor: colours.card,
            color: colours.foreground,
            fontFamily: 'Selawik-Regular',
            fontSize: isLarge ? 17 : 16,
          }}
        />
        <Button
          variant={isLarge ? 'default' : 'outline'}
          style={isLarge ? { minHeight: 56 } : undefined}
          onPress={() => void pasteLink()}
        >
          {isLarge ? 'Paste link' : 'Paste'}
        </Button>
      </View>
      {isCopied && (
        <Text size="small" tone="muted">
          This is the link that you copied. You can switch this off in Settings.
        </Text>
      )}
      {problem && <Alert>{problem}</Alert>}
    </View>
  )
}
