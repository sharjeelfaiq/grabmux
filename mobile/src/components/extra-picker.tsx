import type { Choices } from '@shared/ui/choices'
import { extraChoices } from '@shared/ui/extra-choices'
import { useState } from 'react'
import { Button } from '../ui/button'
import { Choice } from '../ui/choice'
import { Stack } from '../ui/layout'
import { Status, Text } from '../ui/text'

interface ExtraPickerProps {
  choices: Choices
  hasPicture: boolean
}

/** Small files that are saved beside the video, or without it. */
export function ExtraPicker({ choices, hasPicture }: ExtraPickerProps) {
  const { rows, alone } = extraChoices(choices, hasPicture)
  return (
    <>
      {[...rows, ...(alone ? [alone] : [])].map(({ name, isChosen, toggle }) => (
        <Choice key={name} isMany isChosen={isChosen} onChoose={toggle}>
          <Text style={{ flex: 1 }}>{name}</Text>
        </Choice>
      ))}
    </>
  )
}

/** Stands where the qualities are, while no video is saved. */
export function OnlyExtras({ choices, hasPicture }: ExtraPickerProps) {
  const { aloneText, withVideo } = extraChoices(choices, hasPicture)
  return (
    <Stack>
      <Status>{aloneText}</Status>
      <Button style={{ alignSelf: 'flex-start' }} onPress={withVideo.choose}>
        {withVideo.name}
      </Button>
    </Stack>
  )
}

/** The same for every video of a list. */
export function ListExtras({ choices, isOnlySound }: { choices: Choices; isOnlySound: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const { text } = extraChoices(choices)
  return (
    <Stack gap={8}>
      <Button
        isSmall
        style={{ alignSelf: 'flex-start' }}
        accessibilityState={{ expanded: isOpen }}
        onPress={() => setIsOpen(!isOpen)}
      >
        {text ? `Also save: ${text}` : 'Also save'}
      </Button>
      {isOpen && <ExtraPicker choices={choices} hasPicture={!isOnlySound} />}
    </Stack>
  )
}
