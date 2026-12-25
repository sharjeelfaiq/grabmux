import { useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { MoreChoices } from '@/components/more-choices'
import { SoundPicker } from '@/components/sound-picker'
import { SubtitlePicker } from '@/components/subtitle-picker'
import { Button } from '@/components/ui/button'
import { Panel, PanelTitle } from '@/components/ui/panel'
import { VideoChoices, type ChoiceStep } from '@/components/video-choices'

interface ChoicePanelProps {
  label: string
  video: Video
  choices: Choices
  hasSubtitles: boolean
  onClose: () => void
  /** What the video is, above the choices. */
  head: ReactNode
  /** Below the choices. */
  children?: ReactNode
  footer: ReactNode
}

const STEPS: Record<ChoiceStep, { title: string; done: string }> = {
  sound: { title: 'Language of the sound', done: 'Use this sound' },
  subtitles: { title: 'Subtitles', done: 'Use these subtitles' },
  more: { title: 'More choices', done: 'Use these choices' },
}

/** The choices for one video. What is seldom needed opens in the same place, one step deeper. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, onClose, head, children, footer } = props
  const [step, setStep] = useState<ChoiceStep | null>(null)
  if (!step) {
    return (
      <Panel key="all" label={label} onClose={onClose} footer={footer}>
        {head}
        <VideoChoices video={video} choices={choices} hasSubtitles={hasSubtitles} open={setStep} />
        {children}
      </Panel>
    )
  }
  const { title, done } = STEPS[step]
  const back = () => setStep(null)
  return (
    <Panel
      key="step"
      label={title}
      onBack={back}
      onClose={onClose}
      footer={
        <Button variant="default" size="large" onClick={back}>
          {done}
        </Button>
      }
    >
      <PanelTitle title={title}>
        <Button onClick={back}>Back</Button>
      </PanelTitle>
      {step === 'more' && <MoreChoices video={video} choices={choices} />}
      {step === 'sound' && <SoundPicker video={video} choices={choices} />}
      {step === 'subtitles' && <SubtitlePicker video={video} choices={choices} />}
    </Panel>
  )
}
