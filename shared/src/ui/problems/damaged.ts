import { countVideos } from '@shared/common/count-videos'

/** What the user reads when the file with the settings and lists cannot be used. */
export function damagedTexts(copy: { madeAt: number; videos: number } | undefined) {
  const day = copy && new Date(copy.madeAt).toLocaleDateString([], { dateStyle: 'long' })
  return {
    title: 'The file with your history and settings is damaged',
    message:
      'Your saved videos are not affected, but Grabmux cannot read its list of them, the queue or your settings. Whatever you choose, Grabmux keeps the damaged file.',
    copy:
      copy &&
      `Grabmux made a good copy on ${day}, with ${countVideos(copy.videos)} in the history. What came later is missing in it.`,
    useCopy: `Use the copy from ${day}`,
    startNew: 'Start with empty lists',
  }
}
