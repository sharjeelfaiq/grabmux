import type { QueueState, SavedNote } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import type { Site } from '@shared/facts/sites/sites'
import type { BackendOptions } from '@shared/backend/options'
import type { SavedQueueItem } from './queue-store'

/** What the queue needs of what the app gives to the backend. */
export type QueueOptions = Pick<
  BackendOptions,
  | 'queue'
  | 'unfinished'
  | 'howEnded'
  | 'settings'
  | 'pictures'
  | 'kept'
  | 'queuePauseMs'
  | 'mayStartQueue'
  | 'isWoken'
  | 'remindsWhenClosed'
>

export type QueueOutcome =
  | { result: 'saved'; missingSubtitles?: string[]; isHeldBack?: boolean; notes?: SavedNote[] }
  /** The user cancelled this one. It can go on later if its files were kept. */
  | { result: 'cancelled'; keptFiles?: boolean }
  /** It keeps its place, and goes on when it may be downloaded again, or when the user wants its list. */
  | { result: 'held'; pausesList?: boolean }
  /** The message replaces the usual one for this failure. */
  | { result: 'failed'; failure: Failure; message?: string }

/** What happened between the start and the end of the queue. */
export interface QueueRun {
  saved: number
  failed: number
  stop: QueueState['stop']
  /** The user wanted it to pause at this time. */
  isPaused?: boolean
  /** Only a terminal or an AI app wanted these videos, and it says itself what became of them. */
  isQuiet?: boolean
}

/** What the queue needs from the parts around it. */
export interface QueueParts {
  /** Between two videos of one site. */
  pauseMs?: number
  /** Why this site must not be asked before the user says so. */
  earlierBlock?: (site: Site) => Failure | undefined
  /** Downloads one item. It calls onJob when progress reports begin. */
  run: (item: SavedQueueItem, onJob: (jobId: string) => void) => Promise<QueueOutcome>
  onChange: (state: QueueState) => void
  /** Whether something else than the user wanted this one. */
  isByItself?: (item: SavedQueueItem) => true | undefined
  /** What happens beside it at a chosen time. */
  plans?: () => Pick<QueueState, 'schedule' | 'planned' | 'recording'>
  /** Called when this one has failed and the queue goes on without it. */
  onFailed?: (item: SavedQueueItem, failure: Failure) => void
  onEnd?: (run: QueueRun) => void
  /** Whether the connection is free for downloads. */
  mayDownload?: () => boolean | Promise<boolean>
  /** There is no connection at all, so what the user allowed has to wait too. */
  isMissing?: () => boolean
  /** Called when this one is the first to wait for the connection. */
  onHold?: (item: SavedQueueItem, isNew: boolean) => void
  /** What the window should know about the waiting. */
  describeHold?: (id: number) => QueueState['hold']
}
