import { expect, it } from 'vitest'
import { QueuedDetails } from '@shared/backend/queue/queued-details'

it('knows whether the queue ran only for a terminal or an AI app', () => {
  const details = new QueuedDetails()
  details.fromOutside.add(1).add(2)
  expect(details.endRun()).toBe(false)
  details.begin(1)
  details.begin(2)
  expect(details.endRun()).toBe(true)
  // The user waits for one of them.
  details.begin(1)
  details.begin(3)
  expect(details.endRun()).toBe(false)
  details.forget(1)
  details.begin(1)
  expect(details.endRun()).toBe(false)
})
