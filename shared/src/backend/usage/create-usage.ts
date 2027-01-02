import { USAGE_KEY } from '@shared/facts/usage/key'
import { USAGE_ADDRESS } from './send-step'
import { Usage, type UsageOptions } from './usage'

export type UsageTest = Pick<UsageOptions, 'key' | 'address'>

interface CreateOptions extends Omit<UsageOptions, 'key' | 'address'> {
  /** False for development and test copies, which never send anything. */
  isRelease: boolean
  /** Tests bring a key of their own, and a server on the same computer. */
  test?: UsageTest | undefined
  key?: string
}

/** Nothing without a key. Then nobody is asked, nothing is shown and nothing is sent. */
export function createUsage(options: CreateOptions): Usage | undefined {
  const { isRelease, test, key = USAGE_KEY, ...others } = options
  if (test) {
    const isHere = new URL(test.address).hostname === '127.0.0.1'
    return isHere ? new Usage({ ...others, ...test }) : undefined
  }
  return isRelease && key ? new Usage({ ...others, key, address: USAGE_ADDRESS }) : undefined
}
