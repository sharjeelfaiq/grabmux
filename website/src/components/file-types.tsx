import { isPcAhead } from '@/lib/site'

const TYPES = [
  ['MP4', 'Picture and sound, for most players', 'No'],
  ['MKV', 'The same picture and sound in another kind of file', 'No'],
  ['Original', 'Only the sound, the best that the site sends', 'No'],
  ['M4A', 'Only the sound, for more players', 'No'],
  ['MP3', 'Only the sound, for almost every player', 'Yes, which loses a little'],
]

const CELL = 'border-b border-border py-2.5 pr-4 text-left align-top'

/** The kinds of files that both published apps can make. */
export function FileTypes() {
  return (
    <>
      <table className="w-full border-separate border-spacing-0 max-md:text-[16px]">
        <thead>
          <tr>
            {['File', 'What it is for', 'Converted'].map((name) => (
              <th key={name} scope="col" className={`${CELL} font-semibold`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TYPES.map(([type, use, isConverted]) => (
            <tr key={type}>
              <th scope="row" className={`${CELL} font-semibold`}>
                {type}
              </th>
              <td className={CELL}>{use}</td>
              <td className={CELL}>{isConverted}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {isPcAhead ? 'On Windows, Grabmux' : 'Grabmux'} can also convert the sound to other kinds,
        such as FLAC or WAV.
      </p>
    </>
  )
}
