import type { ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { partChoices } from '@shared/ui/parts/part-choices'
import { moreChoices } from '@shared/ui/video/picture-choices'
import type { ChoicesFor } from '@shared/ui/video/preset-choices'
import { OPTION_TITLES, type OptionStep, type videoOptions } from '@shared/ui/video/video-options'
import { ExtraPicker } from './extra-picker'
import { NameForm } from '@/features/files/name-form'
import { PartPicker } from '@/features/parts/part-picker'
import { PresetPicker } from './preset-bar'
import { SizeLimit } from './size-limit'
import { SongForm } from '@/features/files/song-form'
import { SoundPicker } from './sound-picker'
import { SplitPicker } from '@/features/parts/split-picker'
import { SubtitlePicker } from '@/features/text/subtitle-picker'
import { TypePicker } from './type-picker'
import { Block } from '@/ui/block'
import { Button } from '@/ui/button'
import { LINE, LineButton, LineText } from '@/ui/line-button'
import { Panel, PanelTitle } from '@/ui/panel'

interface OptionPageProps {
  title: string
  depth: number
  onBack: () => void
  onClose: () => void
  isOff?: boolean
  /** Above the button. */
  note?: string | null
  children: ReactNode
}

/** A page behind Options. What is chosen there counts at once, so its button only goes back. */
const OptionPage = ({ title, depth, onBack, onClose, isOff, note, children }: OptionPageProps) => (
  <Panel
    label={title}
    depth={depth}
    onBack={onBack}
    onClose={onClose}
    footer={
      <>
        {note && <p role="status">{note}</p>}
        <Button size="large" disabled={isOff} onClick={onBack}>
          Done
        </Button>
      </>
    }
  >
    <PanelTitle title={title} onBack={onBack} />
    {children}
  </Panel>
)

interface OptionsPageProps {
  rows: ReturnType<typeof videoOptions>['rows']
  open: (step: OptionStep) => void
  onBack: () => void
  onClose: () => void
}

/** Everything that is seldom chosen, one line each. */
export const OptionsPage = ({ rows, open, onBack, onClose }: OptionsPageProps) => (
  <OptionPage title="Options" depth={1} onBack={onBack} onClose={onClose}>
    <Block>
      {rows.map(({ step, name, value, isFixed }) =>
        isFixed ? (
          <div key={step} className={LINE}>
            <LineText name={name} value={value} />
          </div>
        ) : (
          <LineButton key={step} name={name} value={value} onClick={() => open(step)} />
        ),
      )}
    </Block>
  </OptionPage>
)

export interface OptionStepPageProps extends ChoicesFor {
  step: OptionStep
  video: Video
  choices: Choices
  /** Several parts of the video can be saved in one go. */
  hasSeveralParts: boolean
  onBack: () => void
  onClose: () => void
}

/** One of those lines, opened. */
export function OptionStepPage(props: OptionStepPageProps) {
  const { step, isGeneral, hasSeveralParts, onBack, onClose, ...about } = props
  const { summary, problem } = partChoices(about.video, about.choices, hasSeveralParts)
  const { saves } = moreChoices(about.video, about.choices)
  const isPart = step === 'part'
  const steps: Record<OptionStep, ReactNode> = {
    preset: <PresetPicker {...about} isGeneral={isGeneral} />,
    subtitles: <SubtitlePicker {...about} />,
    sound: <SoundPicker {...about} />,
    part: <PartPicker {...about} hasSeveral={hasSeveralParts} />,
    name: <NameForm {...about} />,
    song: <SongForm {...about} />,
    type: <TypePicker {...about} />,
    size: (
      <>
        <SizeLimit {...about.choices} />
        {saves && <p role="status">{saves}</p>}
      </>
    ),
    split: <SplitPicker {...about} />,
    extras: <ExtraPicker {...about} />,
  }
  return (
    <OptionPage
      title={OPTION_TITLES[step]}
      depth={2}
      isOff={isPart && problem !== null}
      note={isPart ? summary : null}
      onBack={onBack}
      onClose={onClose}
    >
      {steps[step]}
    </OptionPage>
  )
}
