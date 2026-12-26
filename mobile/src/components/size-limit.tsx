import {
  LIMIT_NOTE,
  LIMIT_OPTIONS,
  LIMIT_PROBLEM,
  limitValue,
  OWN,
  typeLimit,
  type SizeLimitChoices,
} from '@shared/ui/size-limit'
import { useState } from 'react'
import { Select } from '../ui/select'
import { Alert, Text } from '../ui/text'
import { TextField } from '../ui/text-field'

/** The largest size of the file. */
export function SizeLimit(choices: SizeLimitChoices) {
  const { maxMb, chooseMaxMb } = choices
  const value = limitValue(choices)
  const [isOwn, setIsOwn] = useState(value === OWN)
  const [text, setText] = useState(value === OWN ? `${maxMb}` : '')
  const [isWrong, setIsWrong] = useState(false)
  const type = (typed: string) => {
    setText(typed)
    const isFine = typeLimit(typed, choices)
    setIsWrong(!isFine && typed !== '')
    if (!isFine) chooseMaxMb(null)
  }
  return (
    <>
      <Select
        label="Largest size"
        value={isOwn ? OWN : value}
        options={LIMIT_OPTIONS}
        onChange={(picked) => {
          setIsOwn(picked === OWN)
          setText('')
          setIsWrong(false)
          chooseMaxMb(Number(picked) || null)
        }}
      />
      {isOwn && (
        <TextField
          accessibilityLabel="Largest size in MB"
          placeholder="Megabytes, like 200"
          inputMode="numeric"
          value={text}
          onChangeText={type}
        />
      )}
      {isWrong && <Alert>{LIMIT_PROBLEM}</Alert>}
      {maxMb !== null && (
        <Text size="small" tone="muted">
          {LIMIT_NOTE}
        </Text>
      )}
    </>
  )
}
