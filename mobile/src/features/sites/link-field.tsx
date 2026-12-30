import { useSearchOffer } from '@shared/ui/search/search-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useRaised } from '../../ui/colours'
import { IconButton } from '../../ui/icon'
import { moveNext } from '../../ui/motion'
import { FIELD, useWriting } from '../../ui/text-field'

/** Typing adds one letter at a time. Anything much longer was pasted or suggested. */
const PASTED = 8

/** One field for a link, several links or words. */
export function LinkField() {
  const { style, ...writing } = useWriting()
  const { link, state, changeLink, leaveLink, pasteSeveral } = useVideoStore()
  const search = useSearchOffer()
  const [isFocused, setIsFocused] = useState(false)
  const write = (isWriting: boolean) => {
    moveNext()
    setIsFocused(isWriting)
  }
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
        ...{ flex: 1, flexDirection: 'row', alignItems: 'center' },
        minHeight: FIELD.minHeight,
        // A little wider while somebody writes.
        marginRight: isFocused ? 0 : 12,
        paddingRight: 4,
        borderRadius: FIELD.borderRadius,
        backgroundColor: useRaised(),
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
        {...writing}
        value={link}
        onChangeText={onChange}
        onSubmitEditing={search ?? (() => changeLink(link, true))}
        onFocus={() => write(true)}
        onBlur={() => {
          write(false)
          leaveLink()
        }}
        style={{
          ...style,
          ...{ flex: 1, minWidth: 0 },
          minHeight: FIELD.minHeight,
          paddingLeft: FIELD.paddingHorizontal,
          paddingRight: 8,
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
