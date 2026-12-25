import type { Video } from '@shared/api'
import {
  CODEC_NAMES,
  differences,
  matching,
  MAX_FPS,
  versionName,
  wishNames,
} from '@shared/picture'
import type { PictureCodec, PictureWish } from '@shared/picture'
import { CONTAINER_NAMES, versionFor, type Container } from '@shared/quality'
import { chosenIn, type Choices } from './choices'
import { CONTAINER_CHOICES } from './settings-choices'
import { sizeText } from './size-text'

const hasWish = (wish: PictureWish) => Object.values(wish).some(Boolean)

/** The video with only the resolutions that meet the wishes, and with their sizes. */
export function withWishes(video: Video, choices: Choices): Video {
  const { versions } = video
  if (!versions || !hasWish(choices.picture)) return video
  const { version: chosen } = versionFor(versions, chosenIn(choices).quality)
  const { left } = matching(versions, choices.picture)
  const best = left.filter(
    ({ resolution }, index) => left.findIndex((one) => one.resolution === resolution) === index,
  )
  return {
    ...video,
    qualities: best.map((version) => {
      const { resolution, estimatedBytes } =
        chosen?.resolution === version.resolution ? chosen : version
      return { resolution, label: `${resolution}p`, estimatedBytes }
    }),
  }
}

/** The step More choices: what this video has, and what is saved. */
export function moreChoices(video: Video, choices: Choices) {
  const { container, picture, choosePicture, chooseQuality } = choices
  const { versions = [] } = video
  const { version, unmet } = versionFor(versions, chosenIn(choices).quality)
  const { codecs, hdr, speed } = differences(versions)
  const change = (wish: PictureWish) => {
    const next = { ...picture, ...wish }
    // From here on Grabmux looks for the best one again.
    delete next.version
    choosePicture(next)
  }
  const fits: Container[] = version?.fits ?? []
  const isUsual = CONTAINER_CHOICES.some(({ value }) => value === container)
  return {
    /** In one line, for the panel of the video. */
    text: [
      CONTAINER_NAMES[container],
      ...(picture.version && version ? [versionName(version)] : wishNames(picture)),
    ].join(', '),
    containers: [
      ...CONTAINER_CHOICES,
      ...fits.map((value) => ({ value, label: CONTAINER_NAMES[value] })),
    ],
    containerNote:
      isUsual || fits.includes(container)
        ? 'If a player cannot open it, choose Plays anywhere.'
        : `${CONTAINER_NAMES[container]} cannot hold this picture as it is. Choose another file type, or Grabmux will save it as ${container === 'webm' ? 'MKV' : 'MP4'}.`,
    /** Nothing when all have the same type. */
    codecs:
      codecs.length > 1
        ? {
            value: (picture.codec ?? '') as PictureCodec | '',
            options: [
              { value: '' as const, label: 'Any type' },
              ...codecs.map((value) => ({ value, label: CODEC_NAMES[value] })),
            ],
            choose: (codec: PictureCodec | '') => change({ codec: codec || undefined }),
          }
        : null,
    ticks: [
      hdr && {
        label: 'No HDR',
        isChosen: picture.noHdr === true,
        toggle: () => change({ noHdr: picture.noHdr ? undefined : true }),
      },
      speed && {
        label: `At most ${MAX_FPS} pictures a second`,
        isChosen: picture.isSlow === true,
        toggle: () => change({ isSlow: picture.isSlow ? undefined : true }),
      },
    ].filter((tick) => tick !== false),
    problem:
      unmet.length > 0
        ? `This video has no version with ${unmet.join(' and ')}. Grabmux uses the nearest one.`
        : null,
    saves: version ? `Saves ${versionName(version)}, ${sizeText(version.estimatedBytes)}.` : null,
    versions:
      versions.length > 1
        ? versions.map((one) => ({
            id: one.id,
            name: versionName(one),
            size: sizeText(one.estimatedBytes),
            isChosen: one.id === version?.id,
            choose: () => {
              chooseQuality({ kind: 'resolution', resolution: one.resolution })
              choosePicture({ version: one.id })
            },
          }))
        : [],
  }
}

export const CODEC_NOTE =
  'H.264 plays almost everywhere. The other types need less room for the same picture, but older devices may not show them.'
export const VERSIONS_NOTE =
  'These are all the versions that the site offers. Grabmux saves the one you choose as it is.'
