import type { QueueState, RequestInput } from '@shared/api'
import { countVideos } from '@shared/common/count-videos'
import { canTryAgain } from '@shared/facts/problems/failures'
import { qualityName } from '@shared/facts/video/quality'
import { useChangeStore } from './change-store'
import { useDownloadStore } from '@shared/ui/downloads/download-store'
import { useQueueStore } from './queue-store'

type Item = QueueState['items'][number]

/** Saved ones are among the saved videos, unless there is something to say about them. */
const isListed = ({ state, notes, missingSubtitles, isHeldBack }: Item): boolean =>
  state === 'waiting' ||
  state === 'failed' ||
  (state === 'done' && (notes.length > 0 || missingSubtitles.length > 0 || isHeldBack))

/**
 * What both apps show under Next. The video that is being saved has a place of its own, but not
 * while a download that the user started outside the queue is still there.
 */
export function listedVideos({ items, isRunning }: QueueState, isPlaceTaken: boolean) {
  const waiting = items.filter(({ state }) => state === 'waiting')
  const ready = isPlaceTaken ? items.find(({ state }) => state === 'running') : undefined
  const next: Item | undefined =
    ready ?? (isRunning ? waiting.find(({ isStarted }) => isStarted) : waiting[0])
  return {
    rows: items.filter((item) => item === ready || isListed(item)),
    waiting,
    next,
    /** Some of them are not saved before the user starts the queue. */
    needsStart: waiting.some(({ isStarted }) => !isStarted),
  }
}

/** Whether a video waits, and for what. A row begins with it, so nobody has to know what a colour means. */
export type StateWord =
  | 'Next'
  | 'Waiting'
  | 'Paused'
  | 'Planned'
  | 'Waits for Wi-Fi'
  | 'Waits for a connection'
  | 'Being saved'
  | 'Failed'
  | 'Saved'

function wordFor(item: Item, isNext: boolean, { hold, schedule }: QueueState): StateWord {
  if (item.state === 'failed') return 'Failed'
  if (item.state === 'done') return 'Saved'
  if (item.state === 'running') return 'Being saved'
  // Somebody has to start it, or the time that was chosen for the queue.
  if (!item.isStarted) return schedule?.phase === 'waiting' ? 'Planned' : 'Paused'
  if (hold) return hold.canAllow ? 'Waits for Wi-Fi' : 'Waits for a connection'
  return isNext ? 'Next' : 'Waiting'
}

export interface VideoRow {
  item: Item
  word: StateWord
  /** Among those that wait beside it. */
  isFirst: boolean
  isLast: boolean
  isNext: boolean
}
export interface GroupRow {
  group: QueueState['groups'][number]
  videos: VideoRow[]
  /** What the ones that wait have in common. */
  word: StateWord | null
  isFirst: boolean
  isLast: boolean
}

interface Block {
  groupId: number | null
  items: Item[]
}

/** Each list is one, and so is each video without a list. They stand where their next one waits. */
function blocksOf(rows: Item[]): Block[] {
  const blocks = new Map<string, Block>()
  for (const item of rows) {
    const { groupId } = item
    const key = groupId === null ? `video ${item.id}` : `list ${groupId}`
    const block = blocks.get(key) ?? { groupId, items: [] }
    block.items.push(item)
    blocks.set(key, block)
  }
  const places = new Map(rows.map((item, place) => [item, place]))
  const placeOf = ({ items }: Block) => places.get(items.find(isWaiting) ?? items[0]!)!
  return [...blocks.values()]
    .map((block) => ({ block, place: placeOf(block) }))
    .sort((a, b) => a.place - b.place)
    .map(({ block }) => block)
}
const isWaiting = ({ state }: Item) => state === 'waiting'

function rowsOf(queue: QueueState, { rows, next }: ReturnType<typeof listedVideos>) {
  const blocks = blocksOf(rows)
  const movable = blocks.filter(({ items }) => items.some(isWaiting))
  return blocks.map((block): VideoRow | GroupRow => {
    const { items, groupId } = block
    const place = { isFirst: block === movable[0], isLast: block === movable.at(-1) }
    const about = (item: Item) => {
      const isNext = item === next
      return { item, isNext, word: wordFor(item, isNext, queue) }
    }
    const group = queue.groups.find(({ id }) => id === groupId)
    if (!group) return { ...about(items[0]!), ...place }
    const waiting = items.filter(isWaiting)
    const videos = items.map((item) => ({
      ...about(item),
      isFirst: item === waiting[0],
      isLast: item === waiting.at(-1),
    }))
    const word = videos.find(({ item }) => isWaiting(item))?.word ?? null
    return { group, videos, word, ...place }
  })
}

/** Everything under Next while nothing else is being saved. */
export const rowsIn = (queue: QueueState) => rowsOf(queue, listedVideos(queue, false))

/** What the list says and offers, besides the button that the user pressed to change it. */
export function useNextList(queue: QueueState, shown: number) {
  const isPlaceTaken = useDownloadStore(({ download }) => download.status === 'running')
  const listed = listedVideos(queue, isPlaceTaken)
  const { waiting, needsStart } = listed
  const { isRunning, stop, schedule } = queue
  const rows = rowsOf(queue, listed)
  /** Single videos that were not saved. Those of a list stay with it. */
  const failed = rows.filter((row): row is VideoRow => 'item' in row && row.word === 'Failed')
  const others = rows.filter((row) => !failed.includes(row as VideoRow))
  // After a stop, the button is beside the explanation.
  const hasStart = needsStart && !(stop && !isRunning)
  return {
    isEmpty: rows.length === 0,
    failed: failed.slice(0, shown),
    others,
    isMore: Math.max(failed.length, others.length) > shown,
    canChangeAll: waiting.length > 1,
    hasStart,
    /** The time is chosen already, and can be changed where it is shown. */
    hasPlan: hasStart && schedule?.phase !== 'waiting',
  }
}

/** What is said about a whole list, and what can be done with it. */
export function useGroupRow({ group, videos }: GroupRow, { items }: QueueState) {
  const { id: groupId, name, saved } = group
  const change = useQueueStore((state) => state.changeGroup)
  const changeQuality = useChangeStore((store) => store.openGroup)
  const own = items.filter((item) => item.groupId === groupId)
  const count = (state: Item['state']) => own.filter((item) => item.state === state).length
  const waiting = own.filter(isWaiting)
  const again = own.filter(
    ({ state, failure }) => state === 'failed' && canTryAgain(failure ?? 'unknown'),
  ).length
  const isStarted = count('running') > 0 || waiting.some(({ isStarted }) => isStarted)
  const quality = (waiting[0] ?? own[0])?.quality
  return {
    name,
    picture: videos[0]!.item.videoId,
    about: quality && qualityName(quality),
    counts: [
      saved > 0 && `${saved} saved`,
      count('running') > 0 && '1 being saved',
      waiting.length > 0 && `${waiting.length} waiting`,
      count('failed') > 0 && `${count('failed')} not saved`,
    ]
      .filter((text) => text !== false)
      .join(', '),
    hasWaiting: waiting.length > 0,
    isStarted,
    retry: again > 0 ? `Try ${countVideos(again)} again` : null,
    show: `Show ${countVideos(videos.length)}`,
    change: (action: GroupAction) => void change({ groupId, action }),
    changeQuality: () => changeQuality(group),
  }
}
type GroupAction = RequestInput<'queue:group'>['action']

/** So many lines of the queue are shown at first, and with each further press. */
export const SHOWN_ROWS = 50

/** So many videos of a list are shown at first, and with each further press. */
export const SHOWN_VIDEOS = 20
