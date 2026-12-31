// The libraries of other people inside the FFmpeg for Windows. licences/ffmpeg-libraries.json lists them, and
// `npm run ffmpeg-licences` collects their texts in licences/ffmpeg-libraries.txt. docs/licences.md explains it.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export interface Library {
  name: string
  licence: string
  /** The build script that brings it, and which of the addresses in there. */
  part: string
  repo?: number
  /** The settings of FFmpeg that switch it on, without "--enable-". */
  flags?: string[]
  /** Where its licence texts are. */
  files: string[]
  /** A folder with the source code of somebody else. */
  inside?: string
  /** The folder of its source code, when only the licence texts are in the main project. */
  sourceFolder?: string
  /** The name of a file in the folder `subprojects` that names an archive with it. */
  wrap?: string
  /** The licence stands only in the first comment of a source file. */
  onlyFirstComment?: boolean
  /** It is made with Rust, and Cargo.lock lists what else is in it. */
  crates?: boolean
}

interface LibraryTexts {
  libraries: Library[]
  text: string
}

/** Settings that bring in nobody else's library. Schannel is a part of Windows. */
const NO_LIBRARY = ['version3', 'shared', 'schannel']

export const headingOf = ({ name, licence }: Pick<Library, 'name' | 'licence'>) =>
  `${name} (${licence})`

/** Which build of FFmpeg the texts belong to. */
export const firstLineFor = (buildScripts: string) => `Collected for ${buildScripts}`

/** Stops when a library in this FFmpeg has no licence text, or the texts are from another build. */
export function assertLibraryTexts(
  versionOutput: string,
  buildScripts: string,
  { libraries, text }: LibraryTexts,
): void {
  const configuration = /^configuration:.*$/m.exec(versionOutput)?.[0]
  if (!configuration) throw new Error('FFmpeg did not report its build settings')
  const lines = new Set(text.split(/\r?\n/))
  const withText = libraries.filter((library) => lines.has(headingOf(library)))
  const known = new Set([...NO_LIBRARY, ...withText.flatMap(({ flags = [] }) => flags)])
  const enabled = [...configuration.matchAll(/--enable-(\S+)/g)].map(([, flag]) => flag!)
  const missing = [
    ...enabled.filter((flag) => !known.has(flag)),
    ...libraries.filter((library) => !withText.includes(library)).map(({ name }) => name),
  ]
  if (missing.length > 0) {
    throw new Error(`No licence text for these parts of FFmpeg: ${missing.join(', ')}`)
  }
  if (!lines.has(firstLineFor(buildScripts))) {
    throw new Error('The licence texts are from another FFmpeg. Run: npm run ffmpeg-licences')
  }
}

export async function readLibraryTexts(root: string): Promise<LibraryTexts> {
  const read = (name: string) => readFile(join(root, 'licences', name), 'utf8')
  return {
    libraries: JSON.parse(await read('ffmpeg-libraries.json')) as Library[],
    text: await read('ffmpeg-libraries.txt'),
  }
}

/** The licence of FFmpeg and those of its libraries in one text, for About and for a release. */
export async function writeFfmpegLicences(
  vendor: string,
  versionOutput: string,
  buildScripts: string,
  texts: LibraryTexts,
): Promise<void> {
  assertLibraryTexts(versionOutput, buildScripts, texts)
  const own = await readFile(join(vendor, 'ffmpeg', 'LICENSE.txt'), 'utf8')
  await mkdir(join(vendor, 'licences'), { recursive: true })
  await writeFile(
    join(vendor, 'licences', 'ffmpeg.txt'),
    `${own.trimEnd()}\n\n${texts.text.replaceAll('\r\n', '\n')}`,
  )
}
