import { useId } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { soundList } from '@shared/ui/sound-choices'
import { Tick } from '@/components/ui/tick'

interface SoundPickerProps {
  video: Video
  choices: Choices
}

/** The languages in which this video can be heard. */
export function SoundPicker({ video, choices }: SoundPickerProps) {
  const name = useId()
  const { rows, isOne, note } = soundList(video, choices)
  return (
    <>
      <p className="text-sm text-muted-foreground">{note}</p>
      <ul
        aria-label="Languages of the sound"
        className="divide-y divide-border border-y border-border"
      >
        {rows.map((row) => (
          <li key={row.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-2">
              {isOne ? (
                <input
                  type="radio"
                  name={name}
                  checked={row.isChosen}
                  onChange={row.toggle}
                  className="size-5 accent-foreground"
                />
              ) : (
                <Tick checked={row.isChosen} onChange={row.toggle} />
              )}
              <span className="min-w-0 flex-1 wrap-anywhere">{row.name}</span>{' '}
              <span className="text-sm text-muted-foreground tabular-nums">{row.size}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  )
}
