import { useId, useState, type ReactNode } from 'react'
import type { Video } from '@shared/api'
import type { QualityChoice } from '@shared/facts/video/quality'
import { isMusic, siteOf } from '@shared/facts/sites/sites'
import { Button } from '@/ui/button'
import { Radio } from '@/ui/radio'
import { RadioChoices } from '@/ui/radio-choices'
import { WordChoices } from '@/ui/word-tabs'
import { heldBackText, READ_WITHOUT_SIGN_IN } from '@shared/ui/sign-in/held-back'
import {
  missingResolution,
  pictureAgain,
  pictureTiles,
  shortList,
  soundTiles,
  type QualityTile,
} from '@shared/ui/video/quality-tiles'
import { useAppStore } from '@shared/ui/app/app-store'
import { MP3_LEVELS, soundChoices, withMp3Level } from '@shared/ui/settings/settings-choices'
import { useVideoStore } from '@shared/ui/video/video-store'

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
        <WordChoices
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

interface QualitiesProps {
  label: string
  tiles: QualityTile[]
  onChange: (choice: QualityChoice) => void
}

/** One line each: its name, what else is known, and how large the file gets. */
function Qualities({ label, tiles, onChange }: QualitiesProps) {
  const group = useId()
  const [isOpen, setIsOpen] = useState(false)
  const { shown, hidden } = shortList(tiles)
  return (
    <div>
      <div role="radiogroup" aria-label={label} className="flex flex-col gap-0.5 overflow-hidden rounded-lg">
        {(isOpen ? tiles : shown).map(({ key, name, facts, size, choice, isChosen }) => (
          <Radio
            key={key}
            name={group}
            label={[name, facts, size].filter(Boolean).join(', ')}
            isChosen={isChosen}
            onChoose={() => onChange(choice)}
            className="min-h-12 rounded-xs bg-(--row) px-4 hover:bg-(--row-hover) has-checked:rounded-lg has-checked:bg-chosen has-focus-visible:outline-2 has-focus-visible:outline-ring"
          >
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5">
              <span className="font-semibold">{name}</span>
              {facts && <span className="text-sm text-muted-foreground">{facts}</span>}
            </span>
            <span className="text-muted-foreground tabular-nums">{size}</span>
          </Radio>
        ))}
      </div>
      {hidden > 0 && !isOpen && (
        <Button variant="plain" className="-ml-2" onClick={() => setIsOpen(true)}>
          Show smaller ones
        </Button>
      )}
    </div>
  )
}
