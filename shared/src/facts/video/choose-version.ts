import { formatBytes } from '@shared/common/format-bytes'
import { matching, type Version } from './picture'
import { isVideoChoice, nearestResolution, type QualityChoice } from './quality'

/** Of a thousand bytes each, because others count like that, and it is never too much then. */
const BYTES = 1_000_000
/** The rest is for the title, the chapters and what a file needs to hold everything together. */
const FILLED = 0.98
export const limitBytes = (maxMb: number): number => maxMb * BYTES
export const isOverLimit = (bytes: number, maxMb: number): boolean => bytes > limitBytes(maxMb)

interface Chosen {
  /** What is saved. Nothing is known about it when a site does not describe its versions. */
  version?: Version
  /** The wishes that it does not meet. */
  unmet: string[]
  /** Whether it stays under the largest size, if there is one. */
  size?: 'fits' | 'unknown' | 'too-large'
  /** It fits only with the smallest sound of the video. */
  hasSmallSound?: boolean
}

const limitOf = (choice: QualityChoice) => (isVideoChoice(choice) ? choice.maxMb : undefined)

/** One language that the user chose, WebM, MOV and Plays anywhere need a sound of their own. */
function canHaveSmallSound(choice: QualityChoice): boolean {
  if (choice.sounds?.length || choice.kind === 'compatible') return false
  const container = 'container' in choice ? choice.container : undefined
  return container !== 'webm' && container !== 'mov'
}

function wishOf(choice: QualityChoice, versions: readonly Version[]) {
  if (choice.kind === 'best' || choice.kind === 'resolution') return choice.picture ?? {}
  return versions.some(({ codec }) => codec === 'h264') ? { codec: 'h264' as const } : {}
}

/** Why the largest size cannot be kept or promised. */
export function sizeProblem(
  maxMb: number,
  size: Chosen['size'],
  version: Version | undefined,
): string | undefined {
  if (size === 'too-large') {
    const bytes = version?.estimatedBytes
    return `No version of this video fits into ${maxMb} MB. Grabmux will save the smallest one${bytes ? `, about ${formatBytes(bytes)}` : ''}.`
  }
  return size === 'unknown'
    ? `The site does not say how large this video is, so Grabmux cannot promise that it stays under ${maxMb} MB.`
    : undefined
}

/** The versions that a choice leaves, best first. */
export function versionsLeft(
  versions: readonly Version[],
  choice: QualityChoice,
  /** What more languages of the sound need. */
  extraBytes = 0,
): Omit<Chosen, 'version'> & { left: Version[] } {
  const { left, unmet } = matching(versions, wishOf(choice, versions))
  const maxMb = limitOf(choice)
  if (!maxMb) return { left, unmet }
  const room = limitBytes(maxMb) * FILLED - extraBytes
  const hasSmall = canHaveSmallSound(choice)
  const known = left.flatMap((version) => {
    const { estimatedBytes, leastBytes, aacBytes } = version
    const bytes = (choice.kind === 'compatible' && aacBytes) || estimatedBytes
    return bytes === null
      ? []
      : [
          {
            version: { ...version, estimatedBytes: bytes },
            bytes,
            least: (hasSmall && leastBytes) || bytes,
          },
        ]
  })
  const fine = known.filter(({ bytes }) => bytes <= room)
  if (fine.length > 0) return { left: fine.map(({ version }) => version), unmet, size: 'fits' }
  const [first] = known
  if (!first) return { left, unmet, size: 'unknown' }
  const withSmallSound = ({ version, least }: typeof first) => ({
    ...version,
    estimatedBytes: least,
  })
  const small = known.filter(({ least }) => least <= room)
  if (small.length > 0) {
    return { left: small.map(withSmallSound), unmet, size: 'fits', hasSmallSound: true }
  }
  const smallest = known.reduce((a, b) => (b.least < a.least ? b : a))
  return {
    ...{ left: [withSmallSound(smallest)], unmet },
    ...{ size: 'too-large', hasSmallSound: smallest.least < smallest.bytes },
  }
}

/** The version that is saved for a choice. */
export function versionFor(
  versions: readonly Version[],
  choice: QualityChoice,
  extraBytes = 0,
): Chosen {
  if (!isVideoChoice(choice)) return { unmet: [] }
  const wanted = choice.kind === 'compatible' ? undefined : choice.picture?.version
  const exact = wanted && versions.find(({ id }) => id === wanted)
  if (exact) return { version: exact, unmet: [] }
  const { left, unmet, ...about } = versionsLeft(versions, choice, extraBytes)
  const available = left.map(({ resolution }) => resolution)
  const resolution =
    choice.kind === 'resolution' ? nearestResolution(choice.resolution, available) : available[0]
  return {
    ...about,
    version: left.find((version) => version.resolution === resolution),
    unmet: wanted ? ['exactly the chosen picture'] : unmet,
  }
}
