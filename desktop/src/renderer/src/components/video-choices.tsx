import type { ReactNode } from 'react'
import type { Video } from '@shared/api'
import { isMusic, siteOf } from '@shared/sites'
import { subtitlesText, type Choices } from '@shared/ui/choices'
import { CONTAINER_CHOICES } from '@shared/ui/settings-choices'
import { soundList } from '@shared/ui/sound-choices'
import { QualityPicker } from '@/components/quality-picker'
import { RadioChoices } from '@/components/ui/radio-choices'

/** What can be opened from the choices for a video. */
export type ChoiceStep = 'sound' | 'subtitles' | 'more'

interface VideoChoicesProps {
  video: Video
  choices: Choices
  /** Several videos have no subtitles in common. */
  hasSubtitles: boolean
  open: (step: ChoiceStep) => void
}

/** The quality, and below it one line for each wish that has a step of its own. */
export function VideoChoices({ video, choices, hasSubtitles, open }: VideoChoicesProps) {
  const { quality, container, chooseQuality } = choices
  return (
    <>
      <QualityPicker video={video} choice={quality} onChange={chooseQuality} />
      <div className="divide-y divide-border border-y border-border">
        {video.sounds && (
          <Wish name="Sound" value={soundList(video, choices).text} onOpen={() => open('sound')} />
        )}
        {hasSubtitles && !isMusic(siteOf(video.id)) && (
          <Wish
            name="Subtitles"
            value={subtitlesText(video, choices)}
            onOpen={video.subtitles.length > 0 ? () => open('subtitles') : undefined}
          />
        )}
        {(quality.kind === 'best' || quality.kind === 'resolution') && (
          <Wish name="More choices" value={container.toUpperCase()} onOpen={() => open('more')} />
        )}
      </div>
    </>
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
  const about = (
    <>
      <span className="font-semibold">{name}</span>{' '}
      <span className="flex min-w-0 items-center gap-2 text-right text-muted-foreground">
        <span className="line-clamp-2">{value}</span>
        {onOpen && (
          <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden className="shrink-0">
            <path d="m1 1 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
        )}
      </span>
    </>
  )
  const row = 'flex min-h-11.5 w-full items-center justify-between gap-4 text-left'
  return onOpen ? (
    <button type="button" onClick={onOpen} className={`${row} hover:underline`}>
      {about}
    </button>
  ) : (
    <div className={row}>{about}</div>
  )
}

/** The step More choices. */
export function MoreChoices({ choices }: { choices: Choices }) {
  return (
    <Named name="File type">
      <RadioChoices
        label="File type"
        choices={CONTAINER_CHOICES}
        chosen={choices.container}
        onChange={choices.chooseContainer}
      />
      <p className="text-sm text-muted-foreground">
        If a player cannot open it, choose Plays anywhere.
      </p>
    </Named>
  )
}

const Named = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="space-y-2">
    <p aria-hidden className="font-semibold">
      {name}
    </p>
    {children}
  </div>
)
