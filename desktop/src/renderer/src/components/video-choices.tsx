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
import { OnlyExtras } from '@/components/extra-picker'
import { QualityPicker } from '@/components/quality-picker'

/** What can be opened from the choices for a video. */
export type ChoiceStep = 'part' | 'song' | 'sound' | 'subtitles' | 'more'

interface VideoChoicesProps {
  video: Video
  choices: Choices
  /** Several videos have no subtitles, no title and no part in common. */
  hasSubtitles: boolean
  open: (step: ChoiceStep) => void
}

/** The quality, and below it one line for each wish that has a step of its own. */
export function VideoChoices({ video, choices, hasSubtitles, open }: VideoChoicesProps) {
  const { quality, chooseQuality } = choices
  const more = moreChoices(video, choices)
  const isOnlyFiles = isAlone(choices, video)
  const song = hasSubtitles ? songChoices(video, choices) : null
  return (
    <>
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
      {!isOnlyFiles && quality.kind !== 'audio' && more.problem && (
        <p role="status">{more.problem}</p>
      )}
      <div className="divide-y divide-border border-y border-border">
        {hasSubtitles && !isOnlyFiles && (
          <Wish
            name="Part"
            value={partChoices(video, choices, true).text}
            onOpen={() => open('part')}
          />
        )}
        {song && <Wish name="Title and artist" value={song.text} onOpen={() => open('song')} />}
        {video.sounds && !isOnlyFiles && (
          <Wish name="Sound" value={soundList(video, choices).text} onOpen={() => open('sound')} />
        )}
        {hasSubtitles && !isOnlyFiles && !isMusic(siteOf(video.id)) && (
          <Wish
            name="Subtitles"
            value={subtitlesText(video, choices)}
            onOpen={video.subtitles.length > 0 ? () => open('subtitles') : undefined}
          />
        )}
        {!video.isLive && (
          <Wish
            name="More choices"
            value={moreText(video, choices, more.text)}
            onOpen={() => open('more')}
          />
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
