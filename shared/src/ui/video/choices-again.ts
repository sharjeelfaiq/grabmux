import type { Video } from '@shared/api'
import { useAppStore } from '@shared/ui/app/app-store'
import { usualContainerSchema } from '@shared/facts/video/quality'
import { defaultContainer, startingChoices, toChoices } from './choices'
import { qualityValue } from '@shared/ui/settings/settings-choices'
import type { DownloadChoice } from './video-store'

/** What makes two choices the same, without what belongs to one video. */
function gist(choices: ReturnType<typeof startingChoices>): string {
  const { quality, container, picture, maxMb, sounds, split, keepsSponsors, languages } = choices
  const { embedSubtitles, subtitleFormat, extras, isWithoutVideo } = choices
  const place = languages.length > 0 && [embedSubtitles, subtitleFormat]
  return JSON.stringify([
    ...[qualityValue(quality), container, picture, maxMb, sounds],
    ...[split, keepsSponsors, languages, place, extras, isWithoutVideo],
  ])
}

/** What was chosen for this video before. It is known again if it was a preset. */
export function choicesAgain(choice: DownloadChoice, video: Video) {
  const choices = toChoices(choice, video)
  const presets = [null, ...(useAppStore.getState().settings?.presets ?? [])]
  const same = presets
    .map((preset) => startingChoices(preset, { video }))
    .find((start) => gist(start) === gist({ ...start, ...choices }))
  return same ? { ...choices, preset: same.preset, isChanged: false } : choices
}

/** For several videos, only what every one of them can have. */
export function toGeneralChoices(choice: DownloadChoice) {
  const choices = toChoices(choice)
  const { success } = usualContainerSchema.safeParse(choices.container)
  const whole = { pieces: [], isExact: false, split: null, keepsSponsors: false }
  return {
    ...choices,
    ...whole,
    limit: null,
    song: null,
    ownName: null,
    picture: {},
    ...(!success && { container: defaultContainer() }),
  }
}
