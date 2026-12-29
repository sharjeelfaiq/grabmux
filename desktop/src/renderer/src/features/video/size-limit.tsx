import { FUNCTIONS } from '@shared/facts/app/functions'
import { useState } from 'react'
import {
  LIMIT_NOTE,
  LIMIT_OPTIONS,
  LIMIT_PROBLEM,
  limitValue,
  OWN,
  typeLimit,
  type SizeLimitChoices,
} from '@shared/ui/video/size-limit'
import { Named } from '@/ui/named'
import { NativeSelect } from '@/ui/native-select'
import { Field } from '@/ui/text-field'

/** The largest size of the file. Among other choices, its name stands beside it. */
export function SizeLimit({ isNamed, ...choices }: SizeLimitChoices & { isNamed?: boolean }) {
  const { maxMb, chooseMaxMb } = choices
  const value = limitValue(choices)
  const [isOwn, setIsOwn] = useState(value === OWN)
  const [text, setText] = useState(value === OWN ? `${maxMb}` : '')
  const [isWrong, setIsWrong] = useState(false)
  const select = (
    <NativeSelect
      aria-label={FUNCTIONS.sizeLimit.name}
      value={isOwn ? OWN : value}
      onChange={({ target }) => {
        setIsOwn(target.value === OWN)
        setText('')
        setIsWrong(false)
        chooseMaxMb(Number(target.value) || null)
      }}
    >
      {LIMIT_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </NativeSelect>
  )
  return (
    <>
      {isNamed ? <Named name={FUNCTIONS.sizeLimit.name}>{select}</Named> : select}
      {isOwn && (
        <Field
          aria-label={`${FUNCTIONS.sizeLimit.name} in MB`}
          inputMode="numeric"
          className="w-24 flex-none"
          value={text}
          problem={isWrong && LIMIT_PROBLEM}
          onChange={({ target }) => {
            setText(target.value)
            const isFine = typeLimit(target.value, choices)
            setIsWrong(!isFine && target.value !== '')
            if (!isFine) chooseMaxMb(null)
          }}
          beside="MB"
        />
      )}
      {maxMb !== null && <p className="text-sm text-muted-foreground">{LIMIT_NOTE}</p>}
    </>
  )
}
