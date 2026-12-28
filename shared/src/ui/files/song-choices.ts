import type { Video } from '@shared/api'
import type { Song } from '@shared/facts/files/song'
import { useAppStore } from '@shared/ui/app/app-store'
import type { Choices } from '@shared/ui/video/choices'
import { isAlone } from '@shared/ui/video/extra-choices'

type SongChoices = Pick<Choices, 'quality' | 'song' | 'chooseSong' | 'extras' | 'isWithoutVideo'>

const FIELDS = [
  { key: 'title', label: 'Title' },
  { key: 'artist', label: 'Artist' },
  { key: 'album', label: 'Album' },
] as const satisfies { key: keyof Song; label: string }[]

/** What the user wants to be written into the sound file. Nothing while that is what the site says. */
export function songFor(
  { song }: Pick<Choices, 'song'>,
  video: Pick<Video, 'song'> | null | undefined,
): Song | undefined {
  const usual = video?.song
  if (!song || !usual) return undefined
  const own = {
    title: song.title.trim() || usual.title,
    artist: song.artist.trim(),
    album: song.album.trim(),
  }
  return FIELDS.some(({ key }) => own[key] !== usual[key]) ? own : undefined
}

/** Title, artist and album of a sound file. Nothing for videos, and when no details are written. */
export function songChoices(video: Video, choices: SongChoices) {
  const usual = video.song
  const isWritten = useAppStore.getState().settings?.fileDetails !== false
  if (!usual || !isWritten || choices.quality.kind !== 'audio' || isAlone(choices, video)) {
    return null
  }
  const song = choices.song ?? usual
  const shown = songFor(choices, video) ?? usual
  return {
    fields: FIELDS.map(({ key, label }) => ({
      label,
      value: song[key],
      change: (value: string) => choices.chooseSong({ ...song, [key]: value }),
    })),
    /** In one line. */
    text: [shown.artist, shown.title].filter(Boolean).join(', '),
    /** Back to what the site says. */
    reset: songFor(choices, video) ? () => choices.chooseSong(null) : null,
  }
}

export const SONG_NOTE =
  'Music players show these. They are written into the file, and a title that you change is also used for its name.'
