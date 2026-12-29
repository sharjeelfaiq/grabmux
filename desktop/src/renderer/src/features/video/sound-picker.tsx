import { useId } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { soundList } from '@shared/ui/video/sound-choices'
import { BLOCK } from '@/ui/rows/block'
import { Radio, TickRow } from '@/ui/choice'

interface SoundPickerProps {
  video: Video
  choices: Choices
}

/** The languages in which this video can be heard. */
export function SoundPicker({ video, choices }: SoundPickerProps) {
  const group = useId()
  const { rows, isOne, note } = soundList(video, choices)
  return (
    <>
      <p className="text-sm text-muted-foreground">{note}</p>
      <ul aria-label="Languages of the sound" className={`shrink-0 ${BLOCK}`}>
        {rows.map(({ id, name, size, isChosen, toggle }) => {
          const words = (
            <>
              <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>{' '}
              <span className="text-sm text-muted-foreground tabular-nums">{size}</span>
            </>
          )
          return (
            <li key={id}>
              {isOne ? (
                <Radio name={group} isChosen={isChosen} onChoose={toggle}>
                  {words}
                </Radio>
              ) : (
                <TickRow checked={isChosen} onChange={toggle}>
                  {words}
                </TickRow>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
