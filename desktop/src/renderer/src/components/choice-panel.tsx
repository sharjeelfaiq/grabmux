import { useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/choices'
import { partChoices } from '@shared/ui/part-choices'
import { MoreChoices } from '@/components/more-choices'
import { PartPicker } from '@/components/part-picker'
import { PresetBar } from '@/components/preset-bar'
import { SongForm } from '@/components/song-form'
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
  /** These are the choices for several videos. */
  isGeneral?: boolean
  /** Several parts of the video can be saved in one go. */
  hasSeveralParts?: boolean
  onClose: () => void
  /** What the video is, above the choices. */
  head: ReactNode
  /** Below the choices. */
  children?: ReactNode
  footer: ReactNode
}

const STEPS: Record<ChoiceStep, { title: string; done: string }> = {
  part: { title: 'Save only a part', done: 'Use this part' },
  sound: { title: 'Language of the sound', done: 'Use this sound' },
  song: { title: 'Title, artist and album', done: 'Use these details' },
  subtitles: { title: 'Subtitles', done: 'Use these subtitles' },
  more: { title: 'More choices', done: 'Use these choices' },
}

/** The choices for one video. What is seldom needed opens in the same place, one step deeper. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, hasSeveralParts = false } = props
  const { isGeneral, onClose, head, children, footer } = props
  const [step, setStep] = useState<ChoiceStep | null>(null)
  if (!step) {
    return (
      <Panel key="all" label={label} onClose={onClose} footer={footer}>
        {head}
        <PresetBar choices={choices} video={video} isGeneral={isGeneral} />
        <VideoChoices video={video} choices={choices} hasSubtitles={hasSubtitles} open={setStep} />
        {children}
      </Panel>
    )
  }
  const { title, done } = STEPS[step]
  const back = () => setStep(null)
  const { summary, problem, done: doneWithParts } = partChoices(video, choices, hasSeveralParts)
  const isPart = step === 'part'
  return (
    <Panel
      key="step"
      label={title}
      onBack={back}
      onClose={onClose}
      footer={
        <>
          {isPart && summary && <p role="status">{summary}</p>}
          <Button
            variant="default"
            size="large"
            disabled={isPart && problem !== null}
            onClick={back}
          >
            {isPart ? doneWithParts : done}
          </Button>
        </>
      }
    >
      <PanelTitle title={title}>
        <Button onClick={back}>Back</Button>
      </PanelTitle>
      {isPart && <PartPicker video={video} choices={choices} hasSeveral={hasSeveralParts} />}
      {step === 'more' && <MoreChoices video={video} choices={choices} />}
      {step === 'sound' && <SoundPicker video={video} choices={choices} />}
      {step === 'song' && <SongForm video={video} choices={choices} />}
      {step === 'subtitles' && <SubtitlePicker video={video} choices={choices} />}
    </Panel>
  )
}
