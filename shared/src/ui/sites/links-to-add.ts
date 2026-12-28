import { countVideos } from '@shared/common/count-videos'
import { MAX_FROM_LIST } from '@shared/api'
import { checkVideoLink, type SeveralLinks } from '@shared/facts/sites/video-link'
import { useAppStore } from '@shared/ui/app/app-store'
import { useQueueStore } from '@shared/ui/queue/queue-store'
import { useSavedNames } from '@shared/ui/saved/saved-before'
import { useVideoStore } from '@shared/ui/video/video-store'

/** Nobody reads more lines, and a phone takes long to draw them. */
const SHOWN = 100

/** The first lines of a long list, and what stands below them. */
export const firstOf = <T>(lines: readonly T[]) => ({
  lines: lines.slice(0, SHOWN),
  more: lines.length > SHOWN ? `And ${lines.length - SHOWN} more` : null,
})

/** Several links from a text or a file, and which of them go to the queue. */
export function useLinksToAdd(found: Pick<SeveralLinks, 'links'> & Partial<SeveralLinks>) {
  const { links, refused = [], leftOut = 0, file } = found
  const { leavesOutSaved: isLeftOut, leaveOutSaved: leaveOut } = useVideoStore()
  const saved = useSavedNames()
  const items = useQueueStore((state) => state.queue?.items)
  const hasFolder = useAppStore((state) => state.settings?.listFolders ?? true)

  const waiting = new Set(
    items?.flatMap(({ state, videoId }) => (/waiting|running/.test(state) ? videoId : [])),
  )
  const videos = links.map((link) => {
    const check = checkVideoLink(link)
    return { link, id: check.ok ? check.id : '' }
  })
  // Pasted links that wait already are counted when they are added.
  const others = file ? videos.filter(({ id }) => !waiting.has(id)) : videos
  const unsaved = others.filter(({ id }) => !saved.has(id))
  const wanted = isLeftOut ? unsaved : others
  const toAdd = wanted.slice(0, MAX_FROM_LIST).map(({ link }) => link)
  const known = others.length - unsaved.length

  const facts = [
    `${unsaved.length} new`,
    known > 0 && `${known} saved before`,
    videos.length > others.length && `${videos.length - others.length} in the queue already`,
    file && file.repeated > 0 && `${file.repeated} repeated`,
    refused.length > 0 && `${refused.length} that cannot be used`,
  ].filter((fact) => typeof fact === 'string')
  const rest = wanted.length - toAdd.length
  return {
    links: toAdd,
    heading: toAdd.length > 0 ? `${countVideos(toAdd.length)} for the queue` : 'Nothing new to add',
    /** Only for a file, which nobody has looked through before. */
    facts: file ? `In this file: ${facts.join(', ')}.` : null,
    group: file
      ? `They stay together in the queue as "${file.name}"${hasFolder ? ', and are saved in a folder with this name' : ''}.`
      : null,
    /** Null when none of them was saved before. */
    text: known === 0 ? null : `Leave out ${countVideos(known)} that you saved before`,
    isLeftOut,
    leaveOut,
    tooMany:
      rest > 0
        ? `Only ${MAX_FROM_LIST} can be added together. Open the file again for the other ${rest}.`
        : leftOut > 0
          ? `Only the first ${links.length} can be added together. Paste the other ${leftOut} after that.`
          : null,
  }
}
