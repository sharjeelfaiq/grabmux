import { useState } from 'react'
import { View } from 'react-native'
import { findUntested, UNTESTED_SEARCH } from '@shared/ui/search/untested-search'
import { Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { RowBox } from '../../ui/rows/group'

/** Finds a site that yt-dlp knows and nobody tested. */
export function UntestedSearch() {
  const [words, setWords] = useState('')
  const found = findUntested(words)
  const { title, text, label, placeholder } = UNTESTED_SEARCH
  return (
    <RowBox>
      <Text isBold accessibilityRole="header">
        {title}
      </Text>
      <Text>{text}</Text>
      <TextField
        accessibilityLabel={label}
        placeholder={placeholder}
        value={words}
        maxLength={100}
        autoCorrect={false}
        onChangeText={setWords}
      />
      <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
        {found && <Text tone="muted">{found.note}</Text>}
        {found && found.names.length > 0 && <Text>{found.names.join(', ')}</Text>}
      </View>
    </RowBox>
  )
}
