import { Table } from '@/components/guide-parts'
import { onlyOn } from '@/lib/site'

const TYPES = [
  ['MP4', 'Picture and sound, for most players', 'No'],
  ['MKV', 'The same picture and sound in another kind of file', 'No'],
  ['Original', 'Only the sound, the best that the site sends', 'No'],
  ['M4A', 'Only the sound, for more players', 'No'],
  ['MP3', 'Only the sound, for almost every player', 'Yes, which loses a little'],
]

/** The kinds of files that both published apps can make. */
export function FileTypes() {
  return (
    <>
      <Table name="Kinds of files" head={['File', 'What it is for', 'Converted']} rows={TYPES} />
      <p>
        {onlyOn('moreTypes') === 'Windows' ? 'On Windows, Grabmux' : 'Grabmux'} can also convert the
        sound to other kinds, such as FLAC or WAV.
      </p>
    </>
  )
}
