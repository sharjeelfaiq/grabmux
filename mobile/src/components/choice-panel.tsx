import type { Video } from '@shared/api'
import { isMusic, siteOf } from '@shared/sites'
import { subtitlesText, type Choices } from '@shared/ui/choices'
import { CONTAINER_CHOICES } from '@shared/ui/settings-choices'
import { soundList } from '@shared/ui/sound-choices'
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Lines } from '../ui/layout'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Text } from '../ui/text'
import { QualityPicker } from './quality-picker'
import { SoundPicker } from './sound-picker'
import { SubtitlePicker } from './subtitle-picker'

const STEPS = {
  sound: { title: 'Language of the sound', done: 'Use this sound' },
  subtitles: { title: 'Subtitles', done: 'Use these subtitles' },
  more: { title: 'More choices', done: 'Use these choices' },
}

interface ChoicePanelProps {
  label: string
  video: Video
  choices: Choices
  /** Several videos have no subtitles in common. */
  hasSubtitles: boolean
  onClose: () => void
  /** What the video is, above the choices. */
  head: ReactNode
  /** Below the choices. */
  children?: ReactNode
  footer: ReactNode
}

/** The choices for one video. What is seldom needed opens in the same place, one step deeper. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, onClose, head, children, footer } = props
  const { quality, container, chooseQuality } = choices
  const [step, setStep] = useState<keyof typeof STEPS | null>(null)
  if (step) {
    const back = () => setStep(null)
    return (
      <Sheet
        key="step"
        label={STEPS[step].title}
        onBack={back}
        onClose={onClose}
        footer={
          <Button variant="default" onPress={back}>
            {STEPS[step].done}
          </Button>
        }
      >
        <SheetTitle title={STEPS[step].title}>
          <Button isSmall onPress={back}>
            Back
          </Button>
        </SheetTitle>
        {step === 'sound' && <SoundPicker video={video} choices={choices} />}
        {step === 'subtitles' && <SubtitlePicker video={video} choices={choices} />}
        {step === 'more' && (
          <>
            <Text isBold>File type</Text>
            <RadioChoices
              label="File type"
              choices={CONTAINER_CHOICES}
              chosen={container}
              onChange={choices.chooseContainer}
            />
            <Text size="small" tone="muted">
              If a player cannot open it, choose Plays anywhere.
            </Text>
          </>
        )}
      </Sheet>
    )
  }
  return (
    <Sheet key="all" label={label} onClose={onClose} footer={footer}>
      {head}
      <QualityPicker video={video} choice={quality} onChange={chooseQuality} />
      <Lines>
        {[
          video.sounds && (
            <Wish
              key="sound"
              name="Sound"
              value={soundList(video, choices).text}
              onOpen={() => setStep('sound')}
            />
          ),
          hasSubtitles && !isMusic(siteOf(video.id)) && (
            <Wish
              key="subtitles"
              name="Subtitles"
              value={subtitlesText(video, choices)}
              onOpen={video.subtitles.length > 0 ? () => setStep('subtitles') : undefined}
            />
          ),
          (quality.kind === 'best' || quality.kind === 'resolution') && (
            <Wish
              key="more"
              name="More choices"
              value={container.toUpperCase()}
              onOpen={() => setStep('more')}
            />
          ),
        ]}
      </Lines>
      {children}
    </Sheet>
  )
}

interface WishProps {
  name: string
  value: string
  /** Missing when there is nothing to choose. */
  onOpen?: () => void
}

/** One wish: its name and what it is now. */
function Wish({ name, value, onOpen }: WishProps) {
  const colours = useColours()
  const row = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 50,
    paddingVertical: 6,
  } as const
  const about = (
    <>
      <Text isBold>{name}</Text>
      <Text tone="muted" numberOfLines={2} style={{ flex: 1, textAlign: 'right' }}>
        {value}
      </Text>
    </>
  )
  if (!onOpen) return <View style={row}>{about}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${value}`}
      onPress={onOpen}
      style={row}
    >
      {about}
      <Svg width={8} height={14} viewBox="0 0 8 14">
        <Path d="m1 1 6 6-6 6" fill="none" stroke={colours['muted-foreground']} strokeWidth={2} />
      </Svg>
    </Pressable>
  )
}
