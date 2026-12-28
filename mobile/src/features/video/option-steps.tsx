import type { Video } from '@shared/api'
import type { Choices } from '@shared/ui/video/choices'
import { partChoices } from '@shared/ui/parts/part-choices'
import type { ChoicesFor } from '@shared/ui/video/preset-choices'
import { OPTION_TITLES, type OptionStep, type videoOptions } from '@shared/ui/video/video-options'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Rows } from '../../ui/line'
import { LineButton } from '../../ui/line-button'
import { Sheet, SheetTitle } from '../../ui/sheet'
import { Status, Text } from '../../ui/text'
import { ExtraPicker } from './extra-picker'
import { NameForm } from '../files/name-form'
import { PartPicker } from '../parts/part-picker'
import { PresetPicker } from './preset-bar'
import { LimitPicker } from './size-limit'
import { SongForm } from '../files/song-form'
import { SoundPicker } from './sound-picker'
import { SplitPicker } from '../parts/split-picker'
import { SubtitlePicker } from '../text/subtitle-picker'
import { TypePicker } from './type-picker'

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
export const OptionPage = ({
  title,
  depth,
  onBack,
  onClose,
  isOff,
  note,
  children,
}: OptionPageProps) => (
  <Sheet
    key={title}
    label={title}
    depth={depth}
    onBack={onBack}
    onClose={onClose}
    footer={
      <>
        {note && <Status>{note}</Status>}
        <Button variant="default" isLarge disabled={isOff} onPress={onBack}>
          Done
        </Button>
      </>
    }
  >
    <SheetTitle title={title} onBack={onBack} />
    {children}
  </Sheet>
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
    <Rows>
      {rows.map(({ step, name, value, isFixed }) =>
        isFixed ? (
          <View
            key={step}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}
          >
            <Text isBold>{name}</Text>
            <Text tone="muted" style={{ flex: 1, textAlign: 'right' }}>
              {value}
            </Text>
          </View>
        ) : (
          <LineButton key={step} name={name} value={value} onPress={() => open(step)} />
        ),
      )}
    </Rows>
  </OptionPage>
)

interface OptionStepPageProps extends ChoicesFor {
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
  const { step, video, choices, isGeneral, hasSeveralParts, onBack, onClose } = props
  const part = partChoices(video, choices, hasSeveralParts)
  const isPart = step === 'part'
  const about = { video, choices }
  return (
    <OptionPage
      title={OPTION_TITLES[step]}
      depth={2}
      isOff={isPart && part.problem !== null}
      note={isPart ? part.summary : null}
      {...{ onBack, onClose }}
    >
      {step === 'preset' && <PresetPicker {...about} isGeneral={isGeneral} />}
      {step === 'subtitles' && <SubtitlePicker {...about} />}
      {step === 'sound' && <SoundPicker {...about} />}
      {step === 'part' && <PartPicker {...about} hasSeveral={hasSeveralParts} />}
      {step === 'name' && <NameForm {...about} />}
      {step === 'song' && <SongForm {...about} />}
      {step === 'type' && <TypePicker {...about} />}
      {step === 'size' && <LimitPicker {...about} />}
      {step === 'split' && <SplitPicker {...about} />}
      {step === 'extras' && (
        <View>
          <ExtraPicker {...about} />
        </View>
      )}
    </OptionPage>
  )
}
