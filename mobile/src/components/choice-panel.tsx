import type { Video } from '@shared/api'
import { isMusic, siteOf } from '@shared/sites'
import type { Choices } from '@shared/ui/choices'
import { isAlone } from '@shared/ui/extra-choices'
import { hasWishes, moreChoices, withWishes } from '@shared/ui/picture-choices'
import { partChoices } from '@shared/ui/part-choices'
import { moreText } from '@shared/ui/split-choices'
import { songChoices } from '@shared/ui/song-choices'
import { soundList } from '@shared/ui/sound-choices'
import { subtitlesText } from '@shared/ui/subtitle-choices'
import { useState, type ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { Button } from '../ui/button'
import { useColours } from '../ui/colours'
import { Lines } from '../ui/layout'
import { Sheet, SheetTitle } from '../ui/sheet'
import { Status, Text } from '../ui/text'
import { MoreChoices } from './more-choices'
import { OnlyExtras } from './extra-picker'
import { PartPicker } from './part-picker'
import { PresetBar } from './preset-bar'
import { QualityPicker } from './quality-picker'
import { SongForm } from './song-form'
import { SoundPicker } from './sound-picker'
import { SubtitlePicker } from './subtitle-picker'

const STEPS = {
  part: { title: 'Save only a part', done: 'Use this part' },
  sound: { title: 'Language of the sound', done: 'Use this sound' },
  song: { title: 'Title, artist and album', done: 'Use these details' },
  subtitles: { title: 'Subtitles', done: 'Use these subtitles' },
  more: { title: 'More choices', done: 'Use these choices' },
}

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
  /** Below the choices. */
  children?: ReactNode
  footer: ReactNode
}

/** The choices for one video. What is seldom needed opens in the same place, one step deeper. */
export function ChoicePanel(props: ChoicePanelProps) {
  const { label, video, choices, hasSubtitles, hasSeveralParts = false } = props
  const { isGeneral, onClose, head, children, footer } = props
  const { quality, chooseQuality } = choices
  const more = moreChoices(video, choices)
  const isOnlyFiles = isAlone(choices, video)
  const song = hasSubtitles ? songChoices(video, choices) : null
  const [step, setStep] = useState<keyof typeof STEPS | null>(null)
  const part = partChoices(video, choices, hasSeveralParts)
  if (step) {
    const isPart = step === 'part'
    const back = () => setStep(null)
    return (
      <Sheet
        key="step"
        label={STEPS[step].title}
        onBack={back}
        onClose={onClose}
        footer={
          <>
            {isPart && part.summary && <Status>{part.summary}</Status>}
            <Button variant="default" disabled={isPart && part.problem !== null} onPress={back}>
              {isPart ? part.done : STEPS[step].done}
            </Button>
          </>
        }
      >
        <SheetTitle title={STEPS[step].title}>
          <Button isSmall onPress={back}>
            Back
          </Button>
        </SheetTitle>
        {isPart && <PartPicker video={video} choices={choices} hasSeveral={hasSeveralParts} />}
        {step === 'sound' && <SoundPicker video={video} choices={choices} />}
        {step === 'song' && <SongForm video={video} choices={choices} />}
        {step === 'subtitles' && <SubtitlePicker video={video} choices={choices} />}
        {step === 'more' && <MoreChoices video={video} choices={choices} />}
      </Sheet>
    )
  }
  return (
    <Sheet key="all" label={label} onClose={onClose} footer={footer}>
      {head}
      <PresetBar choices={choices} video={video} isGeneral={isGeneral} />
      {isOnlyFiles ? (
        <OnlyExtras choices={choices} hasPicture={video.hasPicture} />
      ) : (
        <QualityPicker
          video={withWishes(video, choices)}
          choice={quality}
          onChange={chooseQuality}
          hasWishes={hasWishes(choices)}
        />
      )}
      {!isOnlyFiles && quality.kind !== 'audio' && more.problem && <Status>{more.problem}</Status>}
      <Lines>
        {[
          hasSubtitles && !isOnlyFiles && (
            <Wish key="part" name="Part" value={part.text} onOpen={() => setStep('part')} />
          ),
          song && (
            <Wish
              key="song"
              name="Title and artist"
              value={song.text}
              onOpen={() => setStep('song')}
            />
          ),
          video.sounds && !isOnlyFiles && (
            <Wish
              key="sound"
              name="Sound"
              value={soundList(video, choices).text}
              onOpen={() => setStep('sound')}
            />
          ),
          hasSubtitles && !isOnlyFiles && !isMusic(siteOf(video.id)) && (
            <Wish
              key="subtitles"
              name="Subtitles"
              value={subtitlesText(video, choices)}
              onOpen={video.subtitles.length > 0 ? () => setStep('subtitles') : undefined}
            />
          ),
          !video.isLive && (
            <Wish
              key="more"
              name="More choices"
              value={moreText(video, choices, more.text)}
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
