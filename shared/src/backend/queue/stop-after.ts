import type { QueueState } from '@shared/api'
import { failureMessage } from '@shared/facts/problems/failures'
import { errorText } from '@shared/backend/common/error-text'
import { classifyFailure } from '@shared/backend/downloads/classify-failure'

/** What the queue says after an error in Grabmux itself. Mostly, the drive with its database is full. */
export function stopAfter(error: unknown): NonNullable<QueueState['stop']> {
  const failure = { kind: classifyFailure(errorText(error)), log: null }
  return { failure, message: failureMessage(failure) }
}
