import { FUNCTIONS } from '@shared/facts/app/functions'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { moreChoices } from '@shared/ui/video/picture-choices'
import {
  LIMIT_NOTE,
  LIMIT_OPTIONS,
  LIMIT_PROBLEM,
  limitValue,
  OWN,
  typeLimit,
  type SizeLimitChoices,
} from '@shared/ui/video/size-limit'
import { useState } from 'react'
import { Choice } from '../../ui/choice'
import { Named } from '../../ui/layout'
import { Select } from '../../ui/select'
import { Alert, Status, Text } from '../../ui/text'
import { TextField } from '../../ui/text-field'
import { Rows } from '../../ui/rows/group'

/** The largest size of the file, among other choices. */
export function SizeLimit(choices: SizeLimitChoices) {
  const limit = useSizeLimit(choices)
  return (
    <>
      <Named name={FUNCTIONS.sizeLimit.name}>
        <Select
          label={FUNCTIONS.sizeLimit.name}
          value={limit.value}
          options={LIMIT_OPTIONS}
          onChange={limit.choose}
        />
      </Named>
      <OwnLimit limit={limit} />
    </>
  )
}

/** The same behind Options, with what it means for this video. */
export function LimitPicker({ video, choices }: { video: Video; choices: Choices }) {
  const limit = useSizeLimit(choices)
  const { problem, saves } = moreChoices(video, choices)
  return (
    <>
      <Rows accessibilityRole="radiogroup" accessibilityLabel={FUNCTIONS.sizeLimit.name}>
        {LIMIT_OPTIONS.map(({ value, label }) => (
          <Choice key={value} isChosen={value === limit.value} onChoose={() => limit.choose(value)}>
            <Text>{label}</Text>
          </Choice>
        ))}
      </Rows>
      <OwnLimit limit={limit} />
      {problem && <Status>{problem}</Status>}
      {saves && <Status>{saves}</Status>}
    </>
  )
}

const OwnLimit = ({ limit }: { limit: ReturnType<typeof useSizeLimit> }) => (
  <>
    {limit.own && (
      <TextField
        accessibilityLabel={`${FUNCTIONS.sizeLimit.name} in MB`}
        placeholder="Megabytes, like 200"
        inputMode="numeric"
        value={limit.own.text}
        onChangeText={limit.own.type}
      />
    )}
    {limit.own?.isWrong && <Alert>{LIMIT_PROBLEM}</Alert>}
    {limit.isSet && (
      <Text size="small" tone="muted">
        {LIMIT_NOTE}
      </Text>
    )}
  </>
)

/** The largest size as the user chooses or types it. */
function useSizeLimit(choices: SizeLimitChoices) {
  const { maxMb, chooseMaxMb } = choices
  const value = limitValue(choices)
  const [isOwn, setIsOwn] = useState(value === OWN)
  const [text, setText] = useState(value === OWN ? `${maxMb}` : '')
  const [isWrong, setIsWrong] = useState(false)
  return {
    value: isOwn ? OWN : value,
    choose: (picked: string) => {
      setIsOwn(picked === OWN)
      setText('')
      setIsWrong(false)
      chooseMaxMb(Number(picked) || null)
    },
    isSet: maxMb !== null,
    /** The field for another size, while it is wanted. */
    own: isOwn
      ? {
          text,
          isWrong,
          type: (typed: string) => {
            setText(typed)
            const isFine = typeLimit(typed, choices)
            setIsWrong(!isFine && typed !== '')
            if (!isFine) chooseMaxMb(null)
          },
        }
      : null,
  }
}
