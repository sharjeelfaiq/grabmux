import { useState, type ReactNode } from 'react'
import { isAlone } from '@shared/ui/video/extra-choices'
import { hasWishes, moreChoices, withWishes } from '@shared/ui/video/picture-choices'
import { usePresets } from '@shared/ui/video/preset-choices'
import { videoOptions, type OptionStep } from '@shared/ui/video/video-options'
import { OnlyExtras } from './extra-picker'
import { OptionsPage, OptionStepPage, type OptionStepPageProps } from './option-steps'
import { QualityPicker } from './quality-picker'
import { Block } from '@/ui/block'
import { LineButton } from '@/ui/line-button'
import { Panel } from '@/ui/panel'

interface ChoicePanelProps extends Omit<OptionStepPageProps, 'step' | 'onBack'> {
  label: string
  /** Several videos have no subtitles, no title and no part in common. */
  hasSubtitles: boolean
  /** What the video is, above the choices. */
  head: ReactNode
  /** Below the choices. */
  children?: ReactNode
  footer: ReactNode
}

/** The quality of one video. Everything else is behind Options, in the same place. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, hasSeveralParts } = props
  const { isGeneral, onClose, head, children, footer } = props
  const [step, setStep] = useState<OptionStep | 'options' | null>(null)
  const { rows, text } = videoOptions(video, choices, { hasSubtitles, hasSeveralParts })
  const { notes } = usePresets(choices, { video, isGeneral })
  if (step === 'options') {
    const back = () => setStep(null)
    return <OptionsPage key="options" rows={rows} open={setStep} onBack={back} onClose={onClose} />
  }
  if (step) {
    const about = { step, video, choices, isGeneral, hasSeveralParts, onClose }
    return <OptionStepPage key={step} onBack={() => setStep('options')} {...about} />
  }
  const { quality, chooseQuality } = choices
  const isOnlyFiles = isAlone(choices, video)
  const { problem } = moreChoices(video, choices)
  return (
    <Panel key="all" label={label} onClose={onClose} footer={footer}>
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
          {!isOnlyFiles && quality.kind !== 'audio' && problem && <p role="status">{problem}</p>}
          {notes.map((note) => (
            <p key={note} role="status">
              {note}
            </p>
          ))}
        </>
      )}
      {children}
      {!video.isPhoto && (
        <Block className="shrink-0">
          <LineButton name="Options" value={text} onClick={() => setStep('options')} />
        </Block>
      )}
    </Panel>
  )
}
