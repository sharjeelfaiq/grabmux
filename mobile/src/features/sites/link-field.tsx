import { useSearchOffer } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { RADIUS, useColours } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { SIZES } from '../../ui/text'

/** Typing adds one letter at a time. Anything much longer was pasted or suggested. */
const PASTED = 8

/** One field for a link, several links or words. */
export function LinkField() {
  const colours = useColours()
  const { link, state, changeLink, leaveLink, pasteSeveral } = useVideoStore()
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
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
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
        // Someone who comes here wants to type, unless there is something to read already.
        autoFocus={link === ''}
        spellCheck={false}
        // Words need a space bar, which the keyboard for addresses makes very small.
        inputMode="text"
        returnKeyType="go"
        maxLength={4000}
        placeholder="Type a link or search"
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
          fontSize: SIZES.normal.fontSize,
        }}
      />
      {link !== '' && (
        <IconButton
          name="close"
          size={20}
          label="Empty the field"
          onPress={() => changeLink('', true)}
        />
      )}
    </View>
  )
}
