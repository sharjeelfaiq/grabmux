import type { QueueSchedule } from '@shared/api'
import { nextTime } from '@shared/facts/queue/next-time'
import { create } from 'zustand'
import { clockText } from '@shared/ui/common/date-text'
import { useQueueStore } from './queue-store'
import { words } from '@shared/ui/common/words'

interface Times {
  /** Such as "02:30". */
  start: string
  /** Null for no pause. */
  pause: string | null
  staysAwake: boolean
}

interface ScheduleStore extends Times {
  isOpen: boolean
  problem: string | null
  open: () => void
  close: () => void
  choose: (change: Partial<Times>) => void
  save: () => Promise<void>
  /** The queue waits for the user again, or goes on without a pause. */
  cancel: () => Promise<void>
}

const NOT_DONE = 'The time could not be saved. Try again.'

const twoDigits = (number: number) => `${number}`.padStart(2, '0')
const timeOf = (at: number): string => {
  const date = new Date(at)
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`
}

export const useScheduleStore = create<ScheduleStore>((set, get) => {
  const send = async (times: Parameters<typeof grabmux.scheduleQueue>[0]) => {
    try {
      useQueueStore.setState({ queue: await grabmux.scheduleQueue(times) })
      set({ isOpen: false, problem: null })
    } catch {
      set({ problem: NOT_DONE })
    }
  }
  return {
    ...{ isOpen: false, problem: null, start: '02:00', pause: null, staysAwake: false },
    open: () => {
      const planned = useQueueStore.getState().queue?.schedule
      set({
        ...{ isOpen: true, problem: null },
        ...(planned && {
          start: timeOf(planned.startAt),
          pause: planned.pauseAt === null ? null : timeOf(planned.pauseAt),
          staysAwake: planned.staysAwake,
        }),
      })
    },
    close: () => set({ isOpen: false }),
    choose: (change) => set({ ...change, problem: null }),
    save: async () => {
      const { start, pause, staysAwake } = get()
      const startAt = nextTime(start, Date.now())
      if (startAt === null) return set({ problem: 'Choose a time for the start.' })
      const pauseAt = pause === null ? null : nextTime(pause, startAt)
      if (pause !== null && pauseAt === null)
        return set({ problem: 'Choose a time for the pause.' })
      await send({ startAt, pauseAt, staysAwake })
    },
    cancel: () => send(null),
  }
})

/** What is said about the chosen times, and what can be done now. */
export function scheduleTexts({ phase, startAt, pauseAt }: QueueSchedule) {
  const pause = pauseAt === null ? '' : clockText(pauseAt)
  switch (phase) {
    case 'waiting':
      return {
        message: `The queue starts ${clockText(startAt)}${pause && ` and pauses ${pause}`}.`,
        note: words.untilStart,
        start: null,
        change: 'Change time',
        cancel: 'Do not start by itself',
      }
    case 'running':
      return {
        message: `The queue pauses ${pause}.`,
        note: 'What is unfinished then is kept, and goes on when you start the queue again.',
        ...{ start: null, change: null, cancel: 'Do not pause' },
      }
    case 'paused':
      return {
        message: `The queue was paused ${pause}, as you wanted.`,
        note: 'The unfinished files are kept.',
        ...{ start: 'Go on now', change: 'Go on later', cancel: 'Close' },
      }
    case 'missed':
      return {
        message: `The queue did not start ${clockText(startAt)}.`,
        note: words.whyMissed,
        ...{ start: 'Start now', change: 'Choose another time', cancel: 'Close' },
      }
  }
}
