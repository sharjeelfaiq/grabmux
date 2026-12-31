import { expect, vi } from 'vitest'
import type { SendState } from '@shared/api'
import type { Door } from '@shared/backend/send/door'
import type { Line } from '@shared/backend/send/line'
import { bothOf, device, until } from './two-devices'

// Phones for tests on a computer. All of them are equal, and each can show a code and read the one of another.

export const opened: { close: () => Promise<void> }[] = []
export async function closeAll() {
  vi.restoreAllMocks()
  for (const side of opened.splice(0)) await side.close()
}

export const film = 'youtube:aaaaaaaaaaa'
export const song = 'youtube:bbbbbbbbbbb'

export function phone(
  name: string,
  change?: (open: Promise<Door>) => Promise<Door>,
  line?: Partial<Line>,
) {
  const own = device(name)
  const side = bothOf(own, change, line)
  opened.push(side)
  const now = () => own.states.at(-1)!
  const reaches = (step: SendState['step']) => until(() => now()?.step === step)
  const says = async (step: SendState['step'], yes: boolean) => {
    await reaches(step)
    side.answer(yes, now().question)
  }
  return { ...own, side, now, reaches, says }
}
type Phone = ReturnType<typeof phone>

/** The one shows a code, and the camera of the other one reads it. */
export async function connectBoth(
  shows: Phone,
  reads: Phone,
  sent: number[] = [],
  back: number[] = [],
) {
  const { step, address } = await shows.side.open({ ids: sent, shows: true })
  expect(step).toBe('code')
  await reads.side.open({ ids: back, address: address! })
  await reads.says('connect', true)
  await shows.reaches('compare')
  await reads.reaches('compare')
  expect(shows.now().digits).toBe(reads.now().digits)
  await Promise.all([shows.says('compare', true), reads.says('compare', true)])
}
