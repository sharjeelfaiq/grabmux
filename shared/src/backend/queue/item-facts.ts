import type { QueueState, SavedNote } from '@shared/api'
import type { QueueOutcome } from './queue-parts'

type Facts = Pick<
  QueueState['items'][number],
  'jobId' | 'missingSubtitles' | 'isHeldBack' | 'notes' | 'log'
>
const NOTHING: Facts = {
  jobId: null,
  missingSubtitles: [],
  isHeldBack: false,
  notes: [] satisfies SavedNote[],
  log: null,
}

/** What is known about the videos of the queue only while the app is open. */
export class ItemFacts {
  private readonly facts = new Map<number, Facts>()

  of(id: number): Facts {
    return this.facts.get(id) ?? NOTHING
  }

  setJob(id: number, jobId: string | null): void {
    this.facts.set(id, { ...this.of(id), jobId })
  }

  setLog(id: number, log: string | null): void {
    this.facts.set(id, { ...this.of(id), log })
  }

  saved(id: number, outcome: Extract<QueueOutcome, { result: 'saved' }>): void {
    const { missingSubtitles = [], isHeldBack = false, notes = [] } = outcome
    this.facts.set(id, { ...this.of(id), missingSubtitles, isHeldBack, notes })
  }
}
