import type { KeptList } from '@shared/api'
import { inWordsOf } from '@shared/common/count-videos'
import { MOST_A_DAY, MOST_AT_ONCE, MOST_GB_A_DAY, type Follow } from '@shared/facts/lists/follow'
import { isByDate, readListLink, tabIn } from '@shared/facts/lists/list-link'
import { qualityName } from '@shared/facts/video/quality'
import { isMusic, siteOf, nameOfSite } from '@shared/facts/sites/sites'
import { useAppStore } from '@shared/ui/app/app-store'
import { TAB_NAMES } from './channel-store'
import { useCollectionStore } from '@shared/ui/saved/collection-store'
import { clockText, dateInSentence } from '@shared/ui/common/date-text'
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

/** With the part of a channel, because each part is a list of its own. */
function keptName({ title, link }: KeptList): string {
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
    const { follow, found } = list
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
      look: follow ? 'Check now' : found > 0 ? 'Look again' : 'Look for new videos',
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

export const FOLLOW_TIMES = [
  { value: 'day', label: 'Once a day' },
  { value: 'week', label: 'Once a week' },
] as const
export const FOLLOW_NOTE = `Only videos that come after you switch this on. With more than ${MOST_AT_ONCE} at once, Grabmux asks you first. Your sign-ins are not used for this. Nothing is deleted when a video disappears from the list.`

function followText({ isPaused, waits, hasBegun, nextAt }: Follow, site: string): string {
  if (isPaused) return 'Saving by itself is paused.'
  const next = clockText(nextAt)
  switch (waits) {
    case 'bot-check':
      return `${site} asked for proof that you are not a bot, so Grabmux does not look there by itself any more. Check now when you want to go on.`
    case 'day-limit':
      return `Grabmux saves up to ${MOST_A_DAY} videos or ${MOST_GB_A_DAY} GB a day by itself, and the limit for today is reached. It goes on ${next}. What waits in the queue starts when you want it.`
    case 'too-many':
      return `More than ${MOST_AT_ONCE} new videos came at once. Choose which ones to save, and Grabmux goes on by itself.`
    case 'connection':
      return `Grabmux had no connection that it may use. It looks again ${next}.`
    case 'not-read':
      return `The list could not be read the last time. Grabmux looks again ${next}.`
    default:
      if (!hasBegun) return 'Grabmux first looks at what the list has now. That is not saved.'
      return `New videos are saved by themselves. Grabmux looks again ${next}.`
  }
}

function statusOf(list: KeptList, isNotRead: boolean): string {
  const { isGone, found, lookedAt } = list
  if (isGone) {
    return `${siteName(list)} does not show this list any more. It was deleted, made private or renamed.`
  }
  if (isNotRead) return 'This list could not be read. Look again later.'
  if (lookedAt === null) return 'What was in it when you kept it does not count as new.'
  const looked = `Grabmux looked ${dateInSentence(lookedAt)}.`
  return found > 0 ? looked : `Nothing new. ${looked}`
}

/** The list whose quality and folder are being changed. */
export function useKeptChange(list: KeptList) {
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
          ? 'You keep this list. In Downloading, you can look for its new videos or let Grabmux save them by itself.'
          : 'Keep this list to get its new videos later. Grabmux looks when you ask, or once a day if you want.',
    ),
    /** Only while the new videos of a kept list are shown. */
    skip: kept && entries.length > 0 ? () => skip(kept.id) : null,
  }
}
