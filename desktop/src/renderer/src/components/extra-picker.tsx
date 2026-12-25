import { useId, useState } from 'react'
import type { Choices } from '@shared/ui/choices'
import { extraChoices } from '@shared/ui/extra-choices'
import { Button } from '@/components/ui/button'
import { Tick } from '@/components/ui/tick'

interface ExtraPickerProps {
  choices: Choices
  hasPicture: boolean
}

/** Small files that are saved beside the video, or without it. */
export function ExtraPicker({ choices, hasPicture }: ExtraPickerProps) {
  const { rows, alone } = extraChoices(choices, hasPicture)
  return (
    <div className="grid gap-2">
      {[...rows, ...(alone ? [alone] : [])].map(({ name, isChosen, toggle }) => (
        <label key={name} className="flex cursor-pointer items-center gap-3">
          <Tick checked={isChosen} onChange={toggle} />
          {name}
        </label>
      ))}
    </div>
  )
}

/** Stands where the qualities are, while no video is saved. */
export function OnlyExtras({ choices, hasPicture }: ExtraPickerProps) {
  const { aloneText, withVideo } = extraChoices(choices, hasPicture)
  return (
    <div className="space-y-3">
      <p role="status">{aloneText}</p>
      <Button onClick={withVideo.choose}>{withVideo.name}</Button>
    </div>
  )
}

/** The same for every video of a list. */
export function ListExtras({ choices, isOnlySound }: { choices: Choices; isOnlySound: boolean }) {
  const [isOpen, setIsOpen] = useState(false)
  const fields = useId()
  const { text } = extraChoices(choices)
  return (
    <div className="space-y-3">
      <Button aria-expanded={isOpen} aria-controls={fields} onClick={() => setIsOpen(!isOpen)}>
        {text ? `Also save: ${text}` : 'Also save'}
      </Button>
      <div id={fields}>{isOpen && <ExtraPicker choices={choices} hasPicture={!isOnlySound} />}</div>
    </div>
  )
}
