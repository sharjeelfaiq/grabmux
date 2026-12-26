import type { KeptList } from '@shared/api'
import { inWordsOf } from '@shared/count-videos'
import { isByDate, readListLink, tabIn } from '@shared/list-link'
import { qualityName } from '@shared/quality'
import { isMusic, siteOf, nameOfSite } from '@shared/sites'
import { useAppStore } from './app-store'
import { TAB_NAMES } from './channel-store'
import { dateInSentence } from './date-text'
import { useKeptStore } from './kept-store'
import { useListStore } from './list-store'
import { useVideoStore } from './video-store'

/** With more lists, only those that have news are shown at first. */
const FEW = 3

export const countNew = (count: number): string =>
  `${count} new ${count === 1 ? 'video' : 'videos'}`

export const FOLDER_NOTE =
  'New videos go there with this quality. Files that are saved already stay where they are.'
export const REMOVE_NOTE =
  'Grabmux then forgets which videos of this list are new. Your files and the history stay.'

/** With the part of a channel, because each part is a list of its own. */
function keptName({ title, link }: KeptList): string {
  const list = readListLink(link)
  const tab = list && tabIn(list)
  return tab && tab !== 'videos' ? `${title}, ${TAB_NAMES[tab]}` : title
}

/** Whether the lists have folders of their own. */
const useListFolders = () => useAppStore((state) => state.settings?.listFolders ?? true)

/** What the page Home shows of the lists that the user keeps. */
export function useKeptLists() {
  const { lists, looking, notRead } = useKeptStore()
  const hasFolders = useListFolders()
  const rows = lists.map((list) => {
    const isLooking = looking?.id === list.id
    const isProblem = !isLooking && (list.isGone || notRead.has(list.id))
    return {
      list,
      name: keptName(list),
      facts: `${qualityName(list.quality)}${hasFolders ? `, folder ${list.folder}` : ''}`,
      isLooking,
      isProblem,
      status: isLooking ? 'Looking for new videos...' : statusOf(list, notRead.has(list.id)),
    }
  })
  return {
    rows,
    /** Those that are shown before the user asks for all. */
    news: rows.length > FEW ? rows.filter((row) => row.list.found > 0 || row.isProblem) : rows,
    looking,
    progress: looking && looking.all > 1 ? `List ${looking.place} of ${looking.all}` : null,
  }
}

function statusOf({ isGone, found, lookedAt, link }: KeptList, isNotRead: boolean): string {
  if (isGone) {
    const site = nameOfSite(siteOf(readListLink(link)?.id ?? ''))
    return `${site} does not show this list any more. It was deleted, made private or renamed.`
  }
  if (isNotRead) return 'This list could not be read. Look again later.'
  if (lookedAt === null) return 'What was in it when you kept it does not count as new.'
  const looked = `Grabmux looked ${dateInSentence(lookedAt)}.`
  return found > 0 ? looked : `Nothing new. ${looked}`
}

/** The list whose quality and folder are being changed. */
export function useKeptChange(list: KeptList) {
  const kept = useKeptStore()
  const hasFolder = useListFolders()
  const close = () => kept.change(null)
  return {
    ...kept,
    title: keptName(list),
    isOnlySound: isMusic(siteOf(readListLink(list.link)?.id ?? '')),
    hasFolder,
    close,
    canSave: kept.folder.trim() !== '',
    showAll: () => {
      close()
      useVideoStore.getState().changeLink(list.link, true)
    },
  }
}

/** For the open list: whether it is kept, and whether it can be. */
export function useKeepList() {
  const { link, of, facts, entries, isComplete, isCutOff, hasPlaylists, kept } = useListStore()
  const { lists, keep, skip, problem } = useKeptStore()
  // The new videos of a playlist are found by knowing all that it had.
  const isKnown = isByDate(of) ? entries.length > 0 || isComplete : isComplete && !isCutOff
  const isKept = lists.some((list) => list.link === link)
  const site = siteOf(readListLink(link)?.id ?? '')
  return {
    isOffered: facts !== null && !hasPlaylists && !kept,
    isKept,
    canKeep: isKnown && !isKept,
    keep,
    problem,
    text: inWordsOf(
      site,
      kept
        ? 'New since you kept this list, without videos that you saved.'
        : isKept
          ? 'You keep this list. Home has a button that looks for its new videos.'
          : 'Keep this list to get its new videos later. Grabmux looks only when you ask.',
    ),
    /** Only while the new videos of a kept list are shown. */
    skip: kept && entries.length > 0 ? () => skip(kept.id) : null,
  }
}
