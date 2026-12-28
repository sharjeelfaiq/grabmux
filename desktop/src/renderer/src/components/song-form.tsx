import type { Video } from '@shared/api'
import { MAX_SONG_TEXT } from '@shared/facts/files/song'
import type { Choices } from '@shared/ui/video/choices'
import { SONG_NOTE, songChoices } from '@shared/ui/files/song-choices'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/text-field'

/** What music players show about a sound file. */
export function SongForm({ video, choices }: { video: Video; choices: Choices }) {
  const song = songChoices(video, choices)
  if (!song) return null
  return (
    <div className="grid justify-items-start gap-4">
      {song.fields.map(({ label, value, change }) => (
        <label key={label} className="grid w-full gap-1.5 font-semibold">
          {label}
          <TextField
            className="font-normal"
            value={value}
            maxLength={MAX_SONG_TEXT}
            onChange={({ target }) => change(target.value)}
          />
        </label>
      ))}
      <p className="text-sm text-muted-foreground">{SONG_NOTE}</p>
      {song.reset && <Button onClick={song.reset}>Undo changes</Button>}
    </div>
  )
}
