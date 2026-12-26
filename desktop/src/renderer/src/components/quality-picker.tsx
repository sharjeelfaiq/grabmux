import { useId, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { QualityChoice } from '@shared/quality'
import { isMusic, siteOf } from '@shared/sites'
import { Button } from '@/components/ui/button'
import { RadioChoices } from '@/components/ui/radio-choices'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/held-back'
import {
  missingResolution,
  pictureAgain,
  pictureTiles,
  soundTiles,
  type QualityTile,
} from '@shared/ui/quality-tiles'
import { useAppStore } from '@shared/ui/app-store'
import { MP3_LEVELS, soundChoices, withMp3Level } from '@shared/ui/settings-choices'
import { useVideoStore } from '@shared/ui/video-store'

interface QualityPickerProps {
  video: Video
  choice: QualityChoice
  onChange: (choice: QualityChoice) => void
  /** Some versions are left out, because of what the user chose besides the resolution. */
  hasWishes?: boolean
}

/** Only what this video has. */
export function QualityPicker({ video, choice, onChange, hasWishes }: QualityPickerProps) {
  const settings = useAppStore((state) => state.settings)
  const { hasPicture, audio } = video
  const isSound = choice.kind === 'audio'
  const sound = soundChoices(video, choice)
  const missing = missingResolution(video, choice, hasWishes === true)
  return (
    <section aria-label="Quality" className="space-y-3">
      {hasPicture && audio && (
        <RadioChoices
          label="What to save"
          choices={[
            { value: false, label: 'Video' },
            { value: true, label: 'Audio only' },
          ]}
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
      {missing && <p role="status">{missing}</p>}
      {!hasPicture && !isMusic(siteOf(video.id)) && (
        <p role="status">This post has photos. Grabmux saves only its sound.</p>
      )}
      {video.heldBack && (
        <div role="status" className="space-y-2">
          <p>{heldBackText(video.heldBack)}</p>
          {video.heldBack === 'signed-in' && (
            <Button onClick={useVideoStore.getState().readWithoutSignIn}>
              {READ_WITHOUT_SIGN_IN}
            </Button>
          )}
        </div>
      )}
      {video.isPartlyProtected && (
        <Note>
          Some versions of this video are copy-protected. Grabmux does not save those, so a quality
          that you see on YouTube may be missing here.
        </Note>
      )}
    </section>
  )
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-sm text-muted-foreground">{children}</p>
)

interface TilesProps {
  label: string
  tiles: QualityTile[]
  onChange: (choice: QualityChoice) => void
}

function Tiles({ label, tiles, onChange }: TilesProps) {
  const name = useId()
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2">
      {tiles.map((tile) => (
        <label
          key={tile.key}
          className="group relative rounded-md bg-muted px-3.5 py-2.5 leading-tight hover:bg-muted-hover has-checked:bg-foreground has-checked:text-background has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
        >
          <input
            type="radio"
            name={name}
            checked={tile.isChosen}
            onChange={() => onChange(tile.choice)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
          <span className="block font-bold">{tile.label}</span>{' '}
          <span className="text-[13px] text-muted-foreground tabular-nums group-has-checked:text-background">
            {tile.note}
          </span>
        </label>
      ))}
    </div>
  )
}
