import { trackName, type SubtitleTrack } from '@shared/subtitles'
import type { Choices } from '@shared/ui/choices'
import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '../ui/button'
import { Choice, RadioChoices } from '../ui/choice'
import { useColours } from '../ui/colours'
import { Text } from '../ui/text'
import { OptionRow } from './option-row'

interface SubtitlePickerProps {
  tracks: SubtitleTrack[]
  choices: Choices
}

/** The languages this video has, and where to put the chosen ones. Closed at first. */
export function SubtitlePicker({ tracks, choices }: SubtitlePickerProps) {
  const colours = useColours()
  const [isOpen, setIsOpen] = useState(false)
  const { quality, languages, embedSubtitles, chooseLanguage, chooseEmbed } = choices
  if (tracks.length === 0) {
    return (
      <OptionRow name="Subtitles">
        <Text tone="muted">This video has no subtitles.</Text>
      </OptionRow>
    )
  }
  const chosen = tracks.filter(({ id }) => languages.includes(id)).map(trackName)
  const isSoundOnly = quality.kind === 'audio'
  return (
    <OptionRow name="Subtitles">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text numberOfLines={2} style={{ flexShrink: 1 }}>
          {chosen.length > 0 ? chosen.join(', ') : 'None'}
        </Text>
        <Button
          variant="link"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setIsOpen(!isOpen)}
        >
          {isOpen ? 'Close the list' : 'Choose subtitles'}
        </Button>
      </View>
      {isOpen && (
        <View style={{ borderTopWidth: 1, borderTopColor: colours.border, paddingTop: 4 }}>
          {tracks.map((track) => (
            <Choice
              key={track.id}
              isMany
              isChosen={languages.includes(track.id)}
              onChoose={() => chooseLanguage(track.id, !languages.includes(track.id))}
            >
              <Text style={{ flex: 1 }}>{trackName(track)}</Text>
            </Choice>
          ))}
          {tracks.some(({ isAutomatic }) => isAutomatic) && (
            <Text size="small" tone="muted">
              YouTube makes automatic captions by speech recognition, so they can have mistakes.
            </Text>
          )}
        </View>
      )}
      {languages.length > 0 && !isSoundOnly && (
        <View style={{ borderTopWidth: 1, borderTopColor: colours.border, paddingTop: 4 }}>
          <RadioChoices
            label="Where to save the subtitles"
            choices={[
              { value: false, label: 'As SRT files beside the video' },
              { value: true, label: 'Inside the video file' },
            ]}
            chosen={embedSubtitles}
            onChange={chooseEmbed}
          />
        </View>
      )}
    </OptionRow>
  )
}
