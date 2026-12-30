import '@shared/ui/common/grabmux'
import type { HistoryList, Video } from '@shared/api'
import { create } from 'zustand'
import type { Choices } from '@shared/ui/video/choices'
import { songChoices } from './song-choices'

type NameChoices = Parameters<typeof songChoices>[1] & Pick<Choices, 'ownName' | 'chooseOwnName'>

/** The name that the user has typed. Nothing while it is the title of the site. */
export function nameFor(choices: NameChoices, video: Video | null | undefined): string | undefined {
  const name = choices.ownName?.trim()
  // For sound, the title in "Title and artist" is also the name of the file.
  if (!video || !name || name === video.title || songChoices(video, choices)) return undefined
  return name
}

/** Another name for one video. Nothing for a sound that has a form for title and artist. */
export function nameChoices(video: Video, choices: NameChoices) {
  if (songChoices(video, choices)) return null
  return {
    value: choices.ownName ?? video.title,
    change: (name: string) => choices.chooseOwnName(name),
    /** In one line. */
    text: nameFor(choices, video) ?? video.title,
    /** Back to the title of the site. */
    reset: choices.ownName === null ? null : () => choices.chooseOwnName(null),
  }
}

export const NAME_NOTE =
  'The file and the entry under Saved get this name. If you leave it empty, they get the title of the site.'

/** What the user reads before a saved video gets another name. */
export function renameTexts({ title, siteTitle, files, quality }: HistoryList[number]) {
  const hasChapters = files !== undefined && quality.split !== undefined
  return {
    value: title,
    note: hasChapters
      ? `Only this entry gets the name. The ${files.length} files and their folder keep theirs.`
      : 'The file gets this name too, and so do the files that Grabmux saved beside it.',
    /** What an empty field stands for. */
    onSite: siteTitle && `On the site it is called: ${siteTitle}`,
  }
}
export const RENAME = 'Change name'

interface NameExample {
  /** How the file would be called now. Null until that is known. */
  file: string | null
  show: (video: Pick<Video, 'id'>, name: string) => Promise<void>
}

/** The finished name for the form, with what Settings say and without what a system refuses. */
export const useNameExample = create<NameExample>((set) => {
  let last = 0
  return {
    file: null,
    show: async ({ id: videoId }, name) => {
      const mine = ++last
      const file = await grabmux.fileNameOf({ videoId, name }).catch(() => null)
      if (mine === last) set({ file })
    },
  }
})
