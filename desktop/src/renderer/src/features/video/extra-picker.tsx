import { FUNCTIONS } from '@shared/facts/app/functions'
import { useId, useState } from 'react'
import { useAppStore } from '@shared/ui/app/app-store'
import { extraChoices, generalSubtitles, type ExtrasFor } from '@shared/ui/video/extra-choices'
import { Button } from '@/ui/button'
import { Named } from '@/ui/named'
import { NativeSelect } from '@/ui/native-select'
import { Tick } from '@/ui/tick'

/** Small files that are saved beside the video, or without it. */
export function ExtraPicker(props: ExtrasFor) {
  return (
    <div className="grid gap-2">
      {extraChoices(props).rows.map(({ name, isChosen, toggle }) => (
        <label key={name} className="flex cursor-pointer items-center gap-3">
          <Tick checked={isChosen} onChange={toggle} />
          {name}
        </label>
      ))}
    </div>
  )
}

/** Stands where the qualities are, while no video is saved. */
export function OnlyExtras(props: ExtrasFor) {
  const { aloneText, withVideo } = extraChoices(props)
  return (
    <div className="space-y-3">
      <p role="status">{aloneText}</p>
      <Button onClick={withVideo.choose}>{withVideo.name}</Button>
    </div>
  )
}

/** The same for every video of a list. */
export function ListExtras(props: ExtrasFor) {
  const [isOpen, setIsOpen] = useState(false)
  const fields = useId()
  const { text } = extraChoices(props)
  return (
    <div className="space-y-3">
      <Button aria-expanded={isOpen} aria-controls={fields} onClick={() => setIsOpen(!isOpen)}>
        {[FUNCTIONS.extras.name, text].filter(Boolean).join(': ')}
      </Button>
      <div id={fields}>
        {isOpen && (
          <div className="unfolds space-y-3">
            <ExtraPicker {...props} />
            <Subtitles {...props} />
          </div>
        )}
      </div>
    </div>
  )
}

function Subtitles({ choices }: ExtrasFor) {
  const subtitles = generalSubtitles(
    choices,
    useAppStore((state) => state.settings),
  )
  if (!subtitles) return null
  const { language, format, isAsked } = subtitles
  return (
    <div className="space-y-3">
      <Named name="Language of the subtitles">
        <NativeSelect
          aria-label="Language of the subtitles"
          value={language.value}
          onChange={({ target }) => language.choose(target.value)}
        >
          {language.options.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Named>
      {isAsked && (
        <Named name="Type of the subtitles">
          <NativeSelect
            aria-label="Type of the subtitles"
            value={format.value}
            onChange={({ target }) => format.choose(target.value as typeof format.value)}
          >
            {format.options.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Named>
      )}
    </div>
  )
}
