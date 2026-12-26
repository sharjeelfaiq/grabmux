import type { Video } from '@shared/api'
import { useAppStore } from './app-store'
import { startingChoices, toChoices } from './choices'
import { qualityValue } from './settings-choices'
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
