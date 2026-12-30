import type { Video } from '@shared/api'
import { formatBytes } from '@shared/common/format-bytes'
import { LANGUAGES } from '@shared/facts/text/language-names'
import {
  languagesText,
  MAX_SOUND_LANGUAGES,
  soundName,
  usualSound,
  wantedSounds,
} from '@shared/facts/video/sound-languages'
import type { Choices } from './choices'

const SEVERAL_SOUNDS_NOTE = `Up to ${MAX_SOUND_LANGUAGES} languages fit into one file. Players start with the first one you choose and can switch to the others.`
const ONE_SOUND_NOTE = 'A file with only sound has one language.'

type SoundChoices = Pick<Choices, 'quality' | 'sounds' | 'chooseSounds'>

/** The languages of the sound of one video, and what a tick does. */
export function soundList({ sounds: tracks = [] }: Video, choices: SoundChoices) {
  const isOne = choices.quality.kind === 'audio'
  const usual = usualSound(tracks)
  const { found } = wantedSounds(tracks, choices.sounds)
  const wanted = isOne ? found.slice(0, 1) : found
  const chosen = wanted.length > 0 ? wanted : usual ? [usual] : []
  const ids = chosen.map(({ id }) => id)
  const choose = (next: string[]) =>
    // Without a choice, it is the original.
    choices.chooseSounds(next.length === 1 && next[0] === usual?.id ? [] : next)
  return {
    isOne,
    note: isOne ? ONE_SOUND_NOTE : SEVERAL_SOUNDS_NOTE,
    text: chosen.map(soundName).join(', ') || 'The usual one',
    rows: tracks.map((track) => {
      const isChosen = ids.includes(track.id)
      return {
        id: track.id,
        name: soundName(track),
        size: track.estimatedBytes ? formatBytes(track.estimatedBytes) : '',
        isChosen,
        toggle: () => {
          if (isOne) choose([track.id])
          else if (isChosen) choose(ids.filter((id) => id !== track.id))
          else if (ids.length < MAX_SOUND_LANGUAGES) choose([...ids, track.id])
        },
      }
    }),
  }
}

/** For videos that were not read yet: the original, or one language if a video has it. */
export function generalSounds({ sounds, chooseSounds }: Pick<Choices, 'sounds' | 'chooseSounds'>) {
  const value = sounds.join(',')
  const usual = [
    { value: '', label: 'Original sound' },
    ...LANGUAGES.map((language) => ({ ...language, label: `${language.label} sound` })),
  ]
  const isUsual = usual.some((one) => one.value === value)
  return {
    value,
    options: isUsual ? usual : [...usual, { value, label: `${languagesText(sounds)} sound` }],
    choose: (picked: string) => chooseSounds(picked === '' ? [] : picked.split(',')),
  }
}
