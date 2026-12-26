import type { Video } from '@shared/api'
import { MAX_SONG_TEXT } from '@shared/song'
import type { Choices } from '@shared/ui/choices'
import { SONG_NOTE, songChoices } from '@shared/ui/song-choices'
import { Button } from '../ui/button'
import { Stack } from '../ui/layout'
import { Text } from '../ui/text'
import { TextField } from '../ui/text-field'

/** What music players show about a sound file. */
export function SongForm({ video, choices }: { video: Video; choices: Choices }) {
  const song = songChoices(video, choices)
  if (!song) return null
  return (
    <Stack>
      {song.fields.map(({ label, value, change }) => (
        <Stack key={label} gap={6}>
          <Text isBold>{label}</Text>
          <TextField
            accessibilityLabel={label}
            value={value}
            maxLength={MAX_SONG_TEXT}
            onChangeText={change}
          />
        </Stack>
      ))}
      <Text tone="muted">{SONG_NOTE}</Text>
      {song.reset && (
        <Button style={{ alignSelf: 'flex-start' }} onPress={song.reset}>
          Undo changes
        </Button>
      )}
    </Stack>
  )
}
