import type { Settings, Video } from '@shared/api'
import { choiceOf } from '@shared/facts/video/preset'
import type { QualityChoice } from '@shared/facts/video/quality'
import { pictureTiles, soundTiles, type QualityTile } from '@shared/ui/video/quality-tiles'

/** One stop on the line of the qualities. */
export interface QualityStep extends Pick<QualityTile, 'size' | 'choice' | 'isChosen'> {
  /** Below the line, like 4K. */
  short: string
  name: string
  facts: string
}

const SMALLEST = 360
const wordOf = (label: string) => /^(\d+p|\d+K)/.exec(label)?.[1] ?? label

/** From the sound alone to the best picture. */
export function qualitySteps(
  video: Video,
  chosen: QualityChoice,
  settings: Settings | null,
): QualityStep[] {
  const isCompatible = [chosen.kind, settings && choiceOf(settings).quality.kind].includes(
    'compatible',
  )
  const tiles = pictureTiles(video, chosen)
  const compatible = tiles.find(({ key }) => key === 'compatible')
  const plays = isCompatible ? video.compatible?.resolution : undefined
  const pictures = video.qualities.flatMap(({ resolution, label }, index): QualityStep[] => {
    const tile = tiles[index]
    if (!tile || (resolution < SMALLEST && !tile.isChosen)) return []
    const short = wordOf(label)
    if (compatible && resolution === plays) {
      return [{ ...compatible, short, name: short, facts: 'Plays anywhere' }]
    }
    const speed = /p(\d+)/.exec(label)?.[1]
    const facts = [index === 0 && 'Best', speed && `${speed} fps`].filter(Boolean).join(', ')
    return [{ ...tile, short, name: short, facts }]
  })
  const sounds = soundTiles(video, chosen)
  const sound = sounds.find(({ isChosen }) => isChosen) ?? sounds[0]
  return [
    ...(sound ? [{ ...sound, short: 'Sound', name: 'Sound only', facts: sound.name }] : []),
    ...pictures.reverse(),
  ]
}
