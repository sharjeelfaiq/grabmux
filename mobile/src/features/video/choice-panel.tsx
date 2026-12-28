import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { isAlone } from '@shared/ui/video/extra-choices'
import { hasWishes, moreChoices, withWishes } from '@shared/ui/video/picture-choices'
import { usePresets } from '@shared/ui/video/preset-choices'
import { videoOptions, type OptionStep } from '@shared/ui/video/video-options'
import { useState, type ReactNode } from 'react'
import { Rows } from '../../ui/rows/group'
import { LineButton } from '../../ui/rows/line-button'
import { Sheet } from '../../ui/above/sheet'
import { Status } from '../../ui/text'
import { OnlyExtras } from './extra-picker'
import { OptionsPage, OptionStepPage } from './option-steps'
import { QualityPicker } from './quality-picker'

interface ChoicePanelProps {
  label: string
  video: Video
  choices: Choices
  /** Several videos have no subtitles, no title and no part in common. */
  hasSubtitles: boolean
  /** These are the choices for several videos. */
  isGeneral?: boolean
  /** Several parts of the video can be saved in one go. */
  hasSeveralParts?: boolean
  onClose: () => void
  /** What the video is, above the choices. */
  head: ReactNode
  /** It begins with a <TopPicture>. */
  hasTopPicture?: boolean
  /** Below the choices. */
  children?: ReactNode
  /** Rows below Options. */
  offers?: ReactNode
  footer: ReactNode
}

/** The quality of one video. Everything else is behind Options, in the same place. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, hasSeveralParts = false } = props
  const { isGeneral, onClose, head, hasTopPicture, children, offers, footer } = props
  const { quality, chooseQuality } = choices
  const [step, setStep] = useState<OptionStep | 'options' | null>(null)
  const { rows, text } = videoOptions(video, choices, { hasSubtitles, hasSeveralParts })
  const { notes } = usePresets(choices, { video, isGeneral })
  const { problem } = moreChoices(video, choices)

  if (step === 'options') {
    return (
      <OptionsPage
        key="options"
        open={setStep}
        onBack={() => setStep(null)}
        {...{ rows, onClose }}
      />
    )
  }
  if (step) {
    const about = { video, choices, isGeneral, hasSeveralParts, onClose }
    return <OptionStepPage key={step} step={step} onBack={() => setStep('options')} {...about} />
  }
  const isOnlyFiles = isAlone(choices, video)
  return (
    <Sheet key="all" {...{ label, onClose, footer, hasTopPicture }}>
      {head}
      {!video.isPhoto && (
        <>
          {isOnlyFiles ? (
            <OnlyExtras video={video} choices={choices} />
          ) : (
            <QualityPicker
              video={withWishes(video, choices)}
              choice={quality}
              onChange={chooseQuality}
              hasWishes={hasWishes(choices)}
            />
          )}
          {!isOnlyFiles && quality.kind !== 'audio' && problem && <Status>{problem}</Status>}
          {notes.map((note) => (
            <Status key={note}>{note}</Status>
          ))}
        </>
      )}
      {children}
      {!video.isPhoto && (
        <Rows>
          <LineButton name="Options" value={text} onPress={() => setStep('options')} />
          {offers}
        </Rows>
      )}
    </Sheet>
  )
}
