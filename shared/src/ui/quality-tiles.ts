import type { Settings, Video } from '@shared/api'
import { formatBytes } from '@shared/format-bytes'
import { choiceOf } from '@shared/preset'
import {
  isVideoChoice,
  missingResolutionMessage,
  nearestResolution,
  type QualityChoice,
} from '@shared/quality'
import { soundChoices, withSoundFormat } from './settings-choices'
import { estimatedBytes } from './size-text'

/** One quality to press. */
export interface QualityTile {
  key: string
  label: string
  note: string
  /** The same for a list: a short name, what else is known, and the size. */
  name: string
  facts: string
  size: string
  choice: QualityChoice
  isChosen: boolean
}

const sizeIn =
  ({ isLive }: Video) =>
  (bytes: number | null | undefined) =>
    bytes ? `${formatBytes(bytes)}${isLive ? ' an hour' : ''}` : 'Size unknown'

/** The resolutions of a video, with the best one first. A quality that it lacks is not there. */
export function pictureTiles(video: Video, chosen: QualityChoice): QualityTile[] {
  const { qualities, compatible, hasPicture } = video
  if (!hasPicture) return []
  const size = sizeIn(video)
  const used = resolutionFor(video, chosen)
  const isBest = chosen.kind === 'best' || (used !== undefined && used === qualities[0]?.resolution)
  const tiles = qualities.map(({ resolution, label, estimatedBytes: bytes }, index): QualityTile =>
    index === 0
      ? {
          key: 'best',
          label,
          note: `Best, ${size(bytes)}`,
          ...{ name: 'Best', facts: labelFacts(label).join(', '), size: size(bytes) },
          choice: { kind: 'best' },
          isChosen: isBest,
        }
      : {
          key: `${resolution}`,
          label,
          note: size(bytes),
          ...listed(label, size(bytes)),
          choice: { kind: 'resolution', resolution },
          isChosen: resolution === used,
        },
  )
  return [
    ...(tiles.length > 0 ? tiles : [bestWithoutFacts(isBest)]),
    {
      key: 'compatible',
      label: 'Plays anywhere',
      note: compatible ? `${compatible.label}, ${size(compatible.estimatedBytes)}` : 'Size unknown',
      name: 'Plays anywhere',
      facts: compatible ? `${labelFacts(compatible.label)[0]} MP4` : 'MP4',
      size: size(compatible?.estimatedBytes),
      choice: { kind: 'compatible' },
      isChosen: chosen.kind === 'compatible',
    },
  ]
}

const bestWithoutFacts = (isChosen: boolean): QualityTile => ({
  key: 'best',
  label: 'Best',
  note: 'Size unknown',
  ...{ name: 'Best', facts: '', size: 'Size unknown' },
  choice: { kind: 'best' },
  isChosen,
})

/** A label of a site, like 1080p60, as "1080p" and "60 fps". */
function labelFacts(label: string): string[] {
  const [, picture, speed] = /^(\d+p)(\d+)$/.exec(label) ?? []
  return picture && speed ? [picture, `${speed} fps`] : [label]
}
function listed(label: string, size: string) {
  const [name = label, facts = ''] = labelFacts(label)
  return { name, facts, size }
}

const SMALLEST_SHOWN = 360
const FEW = 5

/** A long list ends with 360p. The smaller ones are one press away, unless one of them is chosen. */
export function shortList(tiles: QualityTile[]) {
  const isSmall = ({ choice, isChosen }: QualityTile) =>
    !isChosen && choice.kind === 'resolution' && choice.resolution < SMALLEST_SHOWN
  const shown = tiles.length > FEW ? tiles.filter((tile) => !isSmall(tile)) : tiles
  return { shown, hidden: tiles.length - shown.length }
}

/** The kinds of sound that can be saved on their own. */
export function soundTiles(video: Video, chosen: QualityChoice): QualityTile[] {
  const { formats, chosen: format } = soundChoices(video, chosen)
  return formats.map(({ value, label }) => {
    const isChosen = chosen.kind === 'audio' && value === format
    // The size of an MP3 depends on its level.
    const choice = isChosen ? chosen : withSoundFormat(value)
    const note = sizeIn(video)(estimatedBytes(video, choice))
    return { key: value, label, note, name: label, facts: '', size: note, choice, isChosen }
  })
}

/** What is saved for a resolution that the video may not have. */
const resolutionFor = ({ qualities }: Video, choice: QualityChoice): number | undefined =>
  choice.kind === 'resolution'
    ? nearestResolution(
        choice.resolution,
        qualities.map(({ resolution }) => resolution),
      )
    : undefined

/**
 * Says so if the video does not have the resolution that was asked for. With wishes, some of its
 * versions are left out.
 */
export function missingResolution(video: Video, choice: QualityChoice, hasWishes: boolean) {
  const used = resolutionFor(video, choice)
  if (choice.kind !== 'resolution' || used === undefined || used === choice.resolution) return null
  return missingResolutionMessage(choice.resolution, used, hasWishes)
}

/** Back from the sound to the picture: the usual choice of the user, if it is one. */
export function pictureAgain(settings: Settings | null): QualityChoice {
  const usual = settings && choiceOf(settings).quality
  return usual && isVideoChoice(usual) ? usual : { kind: 'best' }
}
