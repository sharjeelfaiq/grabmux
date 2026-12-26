import type { Video } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { isMusic, siteOf } from '@shared/sites'
import { useAppStore } from '@shared/ui/app-store'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/held-back'
import {
  missingResolution,
  pictureAgain,
  pictureTiles,
  soundTiles,
  type QualityTile,
} from '@shared/ui/quality-tiles'
import { MP3_LEVELS, soundChoices, withMp3Level } from '@shared/ui/settings-choices'
import { useVideoStore } from '@shared/ui/video-store'
import { Pressable, useWindowDimensions, View } from 'react-native'
import { Button } from '../ui/button'
import { RadioChoices } from '../ui/choice'
import { RADIUS, useColours } from '../ui/colours'
import { Stack } from '../ui/layout'
import { Released } from '../ui/released'
import { Status, Text } from '../ui/text'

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
        <RadioChoices
          label="What to save"
          choices={KINDS}
          chosen={isSound}
          onChange={(wantsSound) =>
            onChange(wantsSound ? { kind: 'audio' } : pictureAgain(settings))
          }
        />
      )}
      <Tiles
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

interface TilesProps {
  label: string
  tiles: QualityTile[]
  onChange: (choice: QualityChoice) => void
}

const GAP = 8

function Tiles({ label, tiles, onChange }: TilesProps) {
  const colours = useColours()
  // Large letters need more room.
  const columns = useWindowDimensions().fontScale > 1.3 ? 2 : 3
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -GAP / 2 }}
    >
      {tiles.map(({ key, label, note, choice, isChosen }) => (
        <View key={key} style={{ width: `${100 / columns}%`, padding: GAP / 2 }}>
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: isChosen }}
            accessibilityLabel={`${label} ${note}`}
            onPress={() => onChange(choice)}
            style={({ pressed }) => ({
              flexGrow: 1,
              minHeight: 58,
              justifyContent: 'center',
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: RADIUS.medium,
              backgroundColor: isChosen
                ? colours.foreground
                : pressed
                  ? colours['muted-hover']
                  : colours.muted,
            })}
          >
            {({ pressed }) => (
              <>
                {!isChosen && (
                  <Released
                    isPressed={pressed}
                    colour={colours['muted-hover']}
                    radius={RADIUS.medium}
                  />
                )}
                <Text isBold tone={isChosen ? 'onChosen' : 'normal'} style={{ lineHeight: 20 }}>
                  {label}
                </Text>
                <Text
                  size="small"
                  tone={isChosen ? 'onChosen' : 'muted'}
                  style={{ fontSize: 13, lineHeight: 17 }}
                >
                  {note}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      ))}
    </View>
  )
}
