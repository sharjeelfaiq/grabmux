import type { Video } from '@shared/api'
import { CODEC_NAMES, differences, MAX_FPS, versionName, wishNames } from '@shared/picture'
import type { PictureCodec, PictureWish, Version } from '@shared/picture'
import { sizeProblem, versionFor, versionsLeft } from '@shared/choose-version'
import { CONTAINER_NAMES, upTo, type Container } from '@shared/quality'
import { chosenIn, type Choices } from './choices'
import { ofPart } from './part-choices'
import { CONTAINER_CHOICES } from './settings-choices'
import { extraSoundBytes, sizeText } from './size-text'

/** Whether anything besides the resolution decides which version is saved. */
export const hasWishes = ({ picture, maxMb }: Choices): boolean =>
  maxMb !== null || Object.values(picture).some(Boolean)

/** The video with only the resolutions that meet the wishes, and with their sizes. */
export function withWishes(whole: Video, choices: Choices): Video {
  const video = ofPart(whole, choices)
  const { versions } = video
  const { maxMb, sounds } = choices
  if (!hasWishes(choices)) return video
  // The videos of a post have no versions in common, so nobody knows what the limit does.
  if (!versions) return { ...video, ...withoutSizes(video) }
  const { quality } = chosenIn(choices)
  const extra = extraSoundBytes(video, quality, sounds)
  const { version: chosen } = versionFor(versions, quality, extra)
  const pictures = quality.kind === 'compatible' ? { ...quality, kind: 'best' as const } : quality
  const { left } = versionsLeft(versions, pictures, extra)
  const best = left.filter(
    ({ resolution }, index) => left.findIndex((one) => one.resolution === resolution) === index,
  )
  const asQuality = ({ resolution, estimatedBytes }: Version) => ({
    ...{ resolution, estimatedBytes },
    label: `${resolution}p`,
  })
  const limit = maxMb === null ? {} : { maxMb }
  const compatible = versionFor(versions, { kind: 'compatible', ...limit }, extra).version
  return {
    ...video,
    qualities: best.map((version) =>
      asQuality(chosen?.resolution === version.resolution ? chosen : version),
    ),
    compatible: compatible ? asQuality(compatible) : video.compatible,
  }
}

const withoutSizes = ({ qualities, compatible }: Video) => ({
  qualities: qualities.map((one) => ({ ...one, estimatedBytes: null })),
  compatible: compatible && { ...compatible, estimatedBytes: null },
})

/** The step More choices: what this video has, and what is saved. */
export function moreChoices(whole: Video, choices: Choices) {
  const video = ofPart(whole, choices)
  const { picture, choosePicture, chooseQuality, maxMb, chooseMaxMb } = choices
  const { quality } = chosenIn(choices)
  /** Plays anywhere has one type of picture and file. */
  const isCompatible = quality.kind === 'compatible'
  const container = isCompatible ? 'mp4' : choices.container
  const { versions = [] } = video
  const extra = extraSoundBytes(video, quality, choices.sounds)
  const { version, unmet, size } = versionFor(versions, quality, extra)
  const { codecs, hdr, speed } = differences(versions)
  const change = (wish: PictureWish) => {
    const next = { ...picture, ...wish }
    // From here on Grabmux looks for the best one again.
    delete next.version
    choosePicture(next)
  }
  const fits: Container[] = version?.fits ?? []
  const wishes = isCompatible ? [] : wishNames(picture)
  const typeText = [
    CONTAINER_NAMES[container],
    ...(picture.version && version ? [versionName(version)] : wishes),
  ].join(', ')
  const isUsual = CONTAINER_CHOICES.some(({ value }) => value === container)
  return {
    /** In one line, for the panel of the video. */
    text: [typeText, ...(maxMb === null ? [] : [upTo(maxMb)])].join(', '),
    /** The same without the largest size. */
    typeText,
    /** Nothing when it cannot be chosen. */
    containers: isCompatible
      ? null
      : [...CONTAINER_CHOICES, ...fits.map((value) => ({ value, label: CONTAINER_NAMES[value] }))],
    containerNote:
      isUsual || fits.includes(container)
        ? 'If a player cannot open it, choose Plays anywhere.'
        : `${CONTAINER_NAMES[container]} cannot hold this picture as it is. Choose another file type, or Grabmux will save it as ${container === 'webm' ? 'MKV' : 'MP4'}.`,
    /** Nothing when all have the same type. */
    codecs:
      codecs.length > 1 && !isCompatible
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
      hdr &&
        !isCompatible && {
          label: 'No HDR',
          isChosen: picture.noHdr === true,
          toggle: () => change({ noHdr: picture.noHdr ? undefined : true }),
        },
      speed &&
        !isCompatible && {
          label: `At most ${MAX_FPS} pictures a second`,
          isChosen: picture.isSlow === true,
          toggle: () => change({ isSlow: picture.isSlow ? undefined : true }),
        },
    ].filter((tick) => tick !== false),
    problem:
      [
        unmet.length > 0 &&
          `This video has no version with ${unmet.join(' and ')}. Grabmux uses the nearest one.`,
        maxMb !== null && (video.versions ? sizeProblem(maxMb, size, version) : EACH),
      ]
        .filter(Boolean)
        .join(' ') || null,
    saves: version
      ? `Saves ${versionName(version)}, ${sizeText(version.estimatedBytes && version.estimatedBytes + extra)}.`
      : null,
    versions:
      versions.length > 1
        ? versions.map((one) => ({
            id: one.id,
            name: versionName(one),
            size: sizeText(one.estimatedBytes),
            isChosen: one.id === version?.id,
            choose: () => {
              chooseQuality({ kind: 'resolution', resolution: one.resolution })
              chooseMaxMb(null)
              choosePicture({ version: one.id })
            },
          }))
        : [],
  }
}

const EACH =
  'The largest size counts for each video. One that has no version of this size is saved in its smallest.'
export const CODEC_NOTE =
  'H.264 plays almost everywhere. The other types need less room for the same picture, but older devices may not show them.'
export const VERSIONS_NOTE =
  'These are all the versions that the site offers. Grabmux saves the one you choose as it is.'
