import { MAX_FROM_LIST } from '@shared/api'
import { countVideos, inWordsOf } from '@shared/common/count-videos'
import type { FailureKind } from '@shared/facts/problems/failures'
import { formatBytes } from '@shared/common/format-bytes'
import type { ListOrder } from '@shared/facts/lists/list-filter'
import { isByDate, readListLink, type ListLink } from '@shared/facts/lists/list-link'
import { roughSize } from '@shared/facts/lists/list-size'
import type { QualityChoice } from '@shared/facts/video/quality'
import { siteOf, type Site } from '@shared/facts/sites/sites'
import { noteOfStreams } from '@shared/facts/sites/stream-list-links'
import { useAppStore } from '@shared/ui/app/app-store'
import type { OpenedList } from './channel-store'
import { chosenIn } from '@shared/ui/video/choices'
import { hasNothing, isAlone } from '@shared/ui/video/extra-choices'
import { canBeSaved, useListStore, wantedOf, type ListStore } from './list-store'
import { shownOf, viewTexts } from './list-view'
import { useSavedNames } from '@shared/ui/saved/saved-before'

const PROBLEMS: Partial<Record<FailureKind, string>> = {
  private: 'Private',
  removed: 'Removed',
  'members-only': 'For members of the channel',
  purchase: 'Has to be paid for',
  preview: 'Only a short part can be heard',
  password: 'Has a password',
  live: 'Live now',
  upcoming: 'Not started yet',
}
/** Why a video of a list has no tick. */
export const listProblem = (kind: FailureKind): string => PROBLEMS[kind] ?? 'Private or removed'

/** Vimeo names no pictures in its lists, so their rows have no room for one. */
export const hasPicture = (id: string): boolean => siteOf(id) !== 'vimeo'

const WORD: Record<ListLink['kind'], string> = {
  playlist: 'Playlist',
  channel: 'Channel',
  profile: 'Profile',
  collection: 'Collection',
}
/** The words before anything of the list is known. */
export const waitingTexts = ({ list: { kind } }: OpenedList, { refusal }: ListStore) => ({
  title: refusal?.status === 'failed' ? `Problem with this ${kind}` : WORD[kind],
  reading: `Reading the ${kind}...`,
})

/** The words around the list, and what the button does. */
export function useListTexts() {
  const list = useListStore()
  const { facts, entries, isComplete, isCutOff, of, hasPlaylists, kept } = list
  const id = readListLink(list.link)?.id ?? ''
  const site = siteOf(id)
  const count = isComplete ? entries.length : (facts?.count ?? entries.length)
  const wanted = wantedOf(list)
  const isTooMany = wanted.length > MAX_FROM_LIST
  const known = useSavedNames()
  const hasFolder = useAppStore((state) => state.settings?.listFolders ?? true)
  const savedBefore = shownOf(list).videos.filter(
    ({ entry }) => canBeSaved(entry) && known.has(entry.id),
  ).length
  const isAloneEmpty = isAlone(list) && hasNothing(list)
  const size =
    wanted.length > 0 && !isAlone(list) ? sizeOf(bytesOf(list), chosenIn(list).quality, site) : null
  const countAll = hasPlaylists ? countPlaylists : (all: number) => countVideos(all, site)
  return {
    facts: [
      [facts?.owner, isComplete || facts?.count ? countAll(count) : null]
        .filter(Boolean)
        .join(', '),
      facts && noteOfStreams(id, entries.length),
    ]
      .filter(Boolean)
      .join('. '),
    /** Null when everything is there. */
    progress: isComplete ? null : `${countAll(entries.length)} so far...`,
    problem: isCutOff
      ? `The rest of this ${of} could not be read. Open it again to try once more.`
      : isTooMany
        ? `Up to ${countVideos(MAX_FROM_LIST, site)} can be added together. Choose fewer.`
        : null,
    count: countVideos(wanted.length, site),
    canAdd: wanted.length > 0 && !isTooMany && !isAloneEmpty,
    size,
    empty: inWordsOf(site, entries.length > 0 ? 'No video matches.' : `This ${of} has no videos.`),
    folder: !hasFolder
      ? 'The files get no folder of their own, as you chose in Settings.'
      : kept
        ? `The files go into the folder ${kept.folder}.`
        : `The files get a folder with the name of the ${of}.`,
    order: NUMBERED[isByDate(of) && list.order === 'list' ? 'newest' : list.order](of),
    videos: shownOf(list).videos,
    /** Null when none of them was saved before. */
    savedBefore: savedBefore > 0 ? `Saved before: ${countVideos(savedBefore, site)}` : null,
    view: viewTexts(list, site),
    /** Before very many videos are saved. */
    question:
      list.asked && `${countVideos(wanted.length, site)} can take many hours. ${size} Go on?`,
  }
}

const NUMBERED: Record<ListOrder, (of: ListLink['kind']) => string> = {
  list: (of) => `Number the files in the order of the ${of}`,
  reverse: (of) => `Number the files, the ${isByDate(of) ? 'oldest' : `last of the ${of}`} first`,
  newest: () => 'Number the files, the newest first',
}
const countPlaylists = (count: number) => `${count} ${count === 1 ? 'playlist' : 'playlists'}`

/** What those with a tick take up together, as far as the list tells. */
export const bytesOf = (list: ListStore): number | null =>
  roughSize(
    wantedOf(list).map(({ durationSeconds }) => durationSeconds),
    chosenIn(list).quality,
  )

function sizeOf(bytes: number | null, choice: QualityChoice, site: Site): string {
  if (bytes === null) return inWordsOf(site, 'The size is not known before the videos are read.')
  const size = `Roughly ${formatBytes(bytes)}`
  // Only there, the best file can be FLAC, and a list does not tell for which tracks.
  if (site === 'bandcamp' && choice.kind === 'audio' && !choice.format) {
    return `${size}, or much more if the tracks are offered as FLAC.`
  }
  return choice.kind === 'best' && !choice.maxMb
    ? `${size}, or much more if the videos are in 4K.`
    : `${size}.`
}
