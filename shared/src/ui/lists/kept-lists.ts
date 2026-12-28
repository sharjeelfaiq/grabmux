import type { KeptList } from '@shared/api'
import { inWordsOf } from '@shared/common/count-videos'
import { isByDate, readListLink, tabIn } from '@shared/facts/lists/list-link'
import { qualityName } from '@shared/facts/video/quality'
import { isMusic, siteOf, nameOfSite } from '@shared/facts/sites/sites'
import { useAppStore } from '@shared/ui/app/app-store'
import { TAB_NAMES } from './channel-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { dateInSentence } from '@shared/ui/common/date-text'
import { followName, FOLLOWING, followText } from './follow-texts'
import { useKeptStore } from './kept-store'
import { useListStore } from './list-store'
import { useVideoStore } from '@shared/ui/video/video-store'

export const countNew = (count: number): string =>
  `${count} new ${count === 1 ? 'video' : 'videos'}`

export const FOLDER_NOTE =
  'New videos go there with this quality. Files that are saved already stay where they are.'
export const COLLECTION_FOR_NEW = 'Put new videos in a collection'
export const REMOVE_NOTE =
  'Grabmux then forgets which videos of this list are new. Your files and the history stay.'

type NamedList = Pick<KeptList, 'title' | 'link'>

/** With the part of a channel, because each part is a list of its own. */
function keptName({ title, link }: NamedList): string {
  const list = readListLink(link)
  const tab = list && tabIn(list)
  return tab && tab !== 'videos' ? `${title}, ${TAB_NAMES[tab]}` : title
}

/** Whether the lists have folders of their own. */
const useListFolders = () => useAppStore((state) => state.settings?.listFolders ?? true)

/** What the apps show of the lists that the user keeps. */
export function useKeptLists() {
  const { lists, looking, checking, notRead } = useKeptStore()
  const hasFolders = useListFolders()
  const rows = lists.map((list) => {
    const isLooking = looking?.id === list.id || checking === list.id
    const isProblem = !isLooking && (list.isGone || notRead.has(list.id))
    const { follow } = list
    return {
      list,
      name: keptName(list),
      facts: `${qualityName(list.quality)}${hasFolders ? `, folder ${list.folder}` : ''}`,
      isLooking,
      isProblem,
      /** What Grabmux does with this list by itself. */
      following: follow && followText(follow, siteName(list)),
      /** What the button to pause that says. */
      pause: follow && (follow.isPaused ? 'Go on by itself' : 'Pause'),
      status: isLooking ? 'Looking for new videos...' : statusOf(list, notRead.has(list.id)),
    }
  })
  return {
    rows,
    looking,
    progress: looking && looking.all > 1 ? `List ${looking.place} of ${looking.all}` : null,
  }
}

const siteName = ({ link }: KeptList) => nameOfSite(siteOf(readListLink(link)?.id ?? ''))

function statusOf(list: KeptList, isNotRead: boolean): string {
  const { isGone, found, lookedAt } = list
  if (isGone) {
    return `${siteName(list)} does not show this list any more. It was deleted, made private or renamed.`
  }
  if (isNotRead) return 'This list could not be read. Look again later.'
  if (lookedAt === null) return 'What was in it when you followed it does not count as new.'
  const looked = `Grabmux looked ${dateInSentence(lookedAt)}.`
  return found > 0 ? looked : `Nothing new. ${looked}`
}

/** How a list is followed, while the user chooses or changes it. */
export function useKeptChange(list: NamedList) {
  const kept = useKeptStore()
  const collections = useCollectionStore((state) => state.list)
  const hasFolder = useListFolders()
  const close = () => kept.change(null)
  return {
    ...kept,
    title: keptName(list),
    isOnlySound: isMusic(siteOf(readListLink(list.link)?.id ?? '')),
    hasFolder,
    close,
    canSave: kept.folder.trim() !== '',
    /** Empty before there is a collection. */
    collections:
      collections.length === 0
        ? []
        : [{ id: 0, name: 'None' }, ...collections].map(({ id, name }) => ({
            value: id,
            label: name,
          })),
    inCollection: kept.collection ?? 0,
    putInCollection: (id: number) => kept.chooseCollection(id || null),
    showAll: () => {
      close()
      useVideoStore.getState().changeLink(list.link, true)
    },
  }
}

/** For the open list: whether the user follows it, and whether that is possible. */
export function useKeepList() {
  const { link, of, facts, entries, isComplete, isCutOff, hasPlaylists, kept } = useListStore()
  const { lists, following, begin, leave, followOpen, skip } = useKeptStore()
  // The new videos of a playlist are found by knowing all that it had.
  const isKnown = isByDate(of) ? entries.length > 0 || isComplete : isComplete && !isCutOff
  const isKept = lists.some((list) => list.link === link)
  const site = siteOf(readListLink(link)?.id ?? '')
  return {
    isOffered: facts !== null && !hasPlaylists && !kept,
    isKept,
    canKeep: isKnown && !isKept,
    name: followName(of),
    begin,
    /** The step in which the user chooses how, or null. */
    step:
      following !== null && following === link
        ? { list: { title: facts?.title ?? '', link }, leave, follow: followOpen }
        : null,
    text: inWordsOf(
      site,
      kept
        ? `New since you followed this ${of}, without videos that you saved.`
        : isKept
          ? `You follow this ${of}. It is in Downloading, under ${FOLLOWING}.`
          : 'Get its new videos later. Grabmux looks when you ask, or by itself if you want.',
    ),
    /** Only while the new videos of a followed list are shown. */
    skip: kept && entries.length > 0 ? () => skip(kept.id) : null,
  }
}
