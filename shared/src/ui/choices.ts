import {
  DEFAULT_CONTAINER,
  withContainer,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import type { SubtitleChoice } from '@shared/subtitles'
import { useAppStore } from './app-store'

export interface DownloadChoice {
  quality: QualityChoice
  subtitles?: SubtitleChoice
}

/** What the user chooses for one video, on the page Download and for a video in the queue. */
export interface Choices {
  quality: QualityChoice
  chooseQuality: (quality: QualityChoice) => void
  /** The file type, for the qualities that do not have a fixed one. */
  container: Container
  chooseContainer: (container: Container) => void
  /** The chosen subtitles. */
  languages: string[]
  embedSubtitles: boolean
  chooseLanguage: (id: string, isWanted: boolean) => void
  chooseEmbed: (embed: boolean) => void
}

type Change = Partial<Pick<Choices, 'quality' | 'container' | 'languages' | 'embedSubtitles'>>

/** This part of a store. */
export const createChoices = (set: (change: Change) => void, get: () => Choices): Choices => ({
  quality: { kind: 'best' },
  chooseQuality: (quality) => set({ quality }),
  container: DEFAULT_CONTAINER,
  chooseContainer: (container) => set({ container }),
  languages: [],
  embedSubtitles: false,
  chooseLanguage: (id, isWanted) => {
    const others = get().languages.filter((language) => language !== id)
    set({ languages: isWanted ? [...others, id] : others })
  },
  chooseEmbed: (embedSubtitles) => set({ embedSubtitles }),
})

export function chosenIn({
  quality,
  container,
  languages,
  embedSubtitles: embed,
}: Choices): DownloadChoice {
  const subtitles = languages.length > 0 && { subtitles: { languages, embed } }
  return { quality: withContainer(quality, container), ...subtitles }
}

/** Shows a choice that was made before. */
export const toChoices = ({ quality, subtitles }: DownloadChoice) => ({
  quality,
  container: ('container' in quality && quality.container) || defaultContainer(),
  languages: subtitles?.languages ?? [],
  ...(subtitles && { embedSubtitles: subtitles.embed }),
})

export const defaultContainer = () =>
  useAppStore.getState().settings?.defaultContainer ?? DEFAULT_CONTAINER
