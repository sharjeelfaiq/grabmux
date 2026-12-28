import type { Video } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'
import { useAppStore } from '@shared/ui/app/app-store'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/sign-in/held-back'
import {
  missingResolution,
  pictureAgain,
  pictureTiles,
  shortList,
  soundTiles,
  type QualityTile,
} from '@shared/ui/video/quality-tiles'
import { MP3_LEVELS, soundChoices, withMp3Level } from '@shared/ui/settings/settings-choices'
import { useVideoStore } from '@shared/ui/video/video-store'
import { View } from 'react-native'
import { Button } from '../../ui/button'
import { Choice, RadioChoices } from '../../ui/choice'
import { Stack } from '../../ui/layout'
import { SHEET_PADDING } from '../../ui/sheet'
import { Status, Text } from '../../ui/text'
import { useUnfolded } from '../../ui/unfolded'
import { WordTabs } from '../../ui/word-tabs'

interface QualityPickerProps {
  video: Video
  choice: QualityChoice
  onChange: (choice: QualityChoice) => void
  /** Some versions are left out, because of what the user chose besides the resolution. */
  hasWishes?: boolean
}

const KINDS = [
  { value: false, label: 'Video' },
  { value: true, label: 'Audio only' },
]

/** Only what this video has. */
export function QualityPicker({ video, choice, onChange, hasWishes }: QualityPickerProps) {
  const settings = useAppStore((state) => state.settings)
  const { hasPicture, audio, heldBack } = video
  const isSound = choice.kind === 'audio'
  const sound = soundChoices(video, choice)
  const missing = missingResolution(video, choice, hasWishes === true)
  return (
    <Stack>
      {hasPicture && audio && (
        <View style={{ marginHorizontal: -SHEET_PADDING }}>
          <WordTabs
            role="radio"
            label="What to save"
            choices={KINDS}
            chosen={isSound}
            onChange={(wantsSound) =>
              onChange(wantsSound ? { kind: 'audio' } : pictureAgain(settings))
            }
          />
        </View>
      )}
      <Qualities
        label={isSound ? 'Sound format' : 'Resolution'}
        tiles={isSound ? soundTiles(video, choice) : pictureTiles(video, choice)}
        onChange={onChange}
      />
      {isSound && sound.level && (
        <RadioChoices
          label="MP3 quality"
          choices={MP3_LEVELS}
          chosen={sound.level}
          onChange={(level) => onChange(withMp3Level(level))}
        />
      )}
      {isSound && <Note>{sound.note}</Note>}
      {choice.kind === 'compatible' && <Note>Plays anywhere is always saved as MP4.</Note>}
      {missing && <Status>{missing}</Status>}
      {!hasPicture && !isMusic(siteOf(video.id)) && (
        <Status>This post has photos. Grabmux saves only its sound.</Status>
      )}
      {heldBack && <Status>{heldBackText(heldBack)}</Status>}
      {heldBack === 'signed-in' && (
        <Button onPress={useVideoStore.getState().readWithoutSignIn}>{READ_WITHOUT_SIGN_IN}</Button>
      )}
      {video.isPartlyProtected && (
        <Note>
          Some versions of this video are copy-protected. Grabmux does not save those, so a quality
          that you see on YouTube may be missing here.
        </Note>
      )}
    </Stack>
  )
}

const Note = ({ children }: { children: string }) => (
  <Text size="small" tone="muted">
    {children}
  </Text>
)

interface QualitiesProps {
  label: string
  tiles: QualityTile[]
  onChange: (choice: QualityChoice) => void
}

/** One line each: its name, what else is known, and how large the file gets. */
function Qualities({ label, tiles, onChange }: QualitiesProps) {
  const [isOpen, setIsOpen] = useUnfolded()
  const { shown, hidden } = shortList(tiles)
  return (
    <View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={{ gap: 2, borderRadius: 16, overflow: 'hidden' }}
      >
        {(isOpen ? tiles : shown).map(({ key, name, facts, size, choice, isChosen }) => (
          <Choice
            key={key}
            isRow
            isChosen={isChosen}
            label={[name, facts, size].filter(Boolean).join(', ')}
            onChoose={() => onChange(choice)}
          >
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
              <Text isBold>{name}</Text>
              {facts !== '' && <Text tone="muted">{facts}</Text>}
            </View>
            <Text tone="muted" style={{ fontVariant: ['tabular-nums'] }}>
              {size}
            </Text>
          </Choice>
        ))}
      </View>
      {hidden > 0 && !isOpen && (
        <Button variant="link" style={{ alignSelf: 'flex-start' }} onPress={() => setIsOpen(true)}>
          Show smaller ones
        </Button>
      )}
    </View>
  )
}
