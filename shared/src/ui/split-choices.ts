import { extrasText } from '@shared/extras'
import type { Video } from '@shared/api'
import { timeText } from '@shared/time-text'
import { canSplit, countFiles, wantedChapters, type Split } from '@shared/split'
import type { Choices } from './choices'
import { extraChoices, isAlone } from './extra-choices'

export const SPLIT_LABEL = 'One file for each chapter'
export const WHOLE_LABEL = 'Keep the whole video too'
const NONE = 'Choose at least one chapter.'

type SplitChoice = Pick<Choices, 'split'>

/** What is saved when the video is split. Nothing while it stays one file. */
export function splitIn({ chapters, durationSeconds }: Video, { split }: SplitChoice) {
  if (!split || !canSplit(chapters)) return null
  const wanted = wantedChapters(chapters, split)
  const seconds = wanted.reduce((sum, one) => sum + one.endSeconds - one.startSeconds, 0)
  const share = durationSeconds ? Math.min(1, seconds / durationSeconds) : 1
  const whole = split.keepsWhole ? 1 : 0
  return {
    files: wanted.length + whole,
    /** How large all files are, compared with the whole video. */
    times: share + whole,
    problem: wanted.length === 0 ? NONE : null,
  }
}

/** The choice of the chapters in the step More choices. Nothing for a video without any. */
export function splitChoices(video: Video, choices: Choices) {
  const { chapters } = video
  if (!canSplit(chapters)) return null
  const { split, chooseSplit, quality } = choices
  const change = (wish: Partial<Split>) => chooseSplit({ ...split, ...wish })
  const without = split?.without ?? []
  const found = splitIn(video, choices)
  return {
    isOn: split !== null,
    turn: (isOn: boolean) => chooseSplit(isOn ? {} : null),
    note: `The video is downloaded once and then split. ${
      quality.kind === 'audio'
        ? ''
        : 'The picture is not converted, so a file can begin a few seconds before its chapter. '
    }The files are numbered and go into a folder with the title of the video.`,
    chapters: split
      ? chapters.map(({ title, startSeconds, endSeconds }) => {
          const isChosen = !without.includes(startSeconds)
          const others = without.filter((start) => start !== startSeconds)
          return {
            key: startSeconds,
            title,
            length: timeText(Math.round(endSeconds - startSeconds)),
            isChosen,
            toggle: () => change({ without: isChosen ? [...others, startSeconds] : others }),
          }
        })
      : [],
    keepsWhole: split?.keepsWhole === true,
    keepWhole: () => change({ keepsWhole: split?.keepsWhole ? undefined : true }),
    /** Below the chapters: what is saved, or what is wrong. */
    problem: found?.problem ?? null,
    summary: found && !found.problem ? `Saves ${countFiles(found.files)}.` : null,
  }
}

/** The row More choices in one line. Sound has only these two choices there. */
export function moreText(video: Video, choices: Choices, ofPicture: string): string {
  const found = splitIn(video, choices)
  const split = found && (found.problem ?? `${countFiles(found.files)}, one for each chapter`)
  if (isAlone(choices, video)) return extraChoices({ choices, video }).text ?? 'Nothing yet'
  // The subtitles have a row of their own.
  const { extras } = choices
  const isSound = choices.quality.kind === 'audio'
  return [!isSound && ofPicture, split, extrasText(extras)].filter(Boolean).join(', ') || 'One file'
}
