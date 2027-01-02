import type { Fetch } from '@shared/backend/engines/releases'
import type { Sent } from '@shared/facts/usage/steps'

/** The servers of PostHog in Frankfurt. */
export const USAGE_ADDRESS = 'https://eu.i.posthog.com/i/v0/e/'
/** A blocker may never answer. */
const LIMIT_MS = 10_000
const HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent': 'Grabmux',
  // Windows would add the language of the computer.
  'Accept-Language': 'en',
}

interface Receiver {
  key: string
  address: string
  fetch: Fetch
}

/** What PostHog gets for one step. */
const bodyOf = (key: string, { step, system, version, week, number }: Sent) => ({
  api_key: key,
  event: 'value' in step ? `${step.step} ${step.value}` : step.step,
  distinct_id: number,
  properties: {
    ...{ system, version, week },
    // No profile of a person, no place, and no internet address beside the step.
    $process_person_profile: false,
    $geoip_disable: true,
    $ip: '0.0.0.0',
  },
})

/**
 * One request for one step, which nobody repeats. Answers whether the step has left the device, also when that is only
 * possible because it was stopped on its way.
 */
export async function sendStep(
  { key, address, fetch }: Receiver,
  sent: Sent,
  stopped: AbortSignal,
): Promise<boolean> {
  const stopping = new AbortController()
  const stop = () => stopping.abort()
  const limit = setTimeout(stop, LIMIT_MS)
  stopped.addEventListener('abort', stop)
  try {
    const response = await fetch(address, {
      method: 'POST',
      headers: HEADERS,
      body: JSON.stringify(bodyOf(key, sent)),
      credentials: 'omit',
      redirect: 'error',
      signal: stopping.signal,
    })
    // Nobody reads the answer.
    void response.body?.cancel().catch(() => undefined)
    return true
  } catch {
    return stopping.signal.aborted
  } finally {
    clearTimeout(limit)
    stopped.removeEventListener('abort', stop)
  }
}
