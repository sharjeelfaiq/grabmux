import '@shared/ui/common/grabmux'
import type { EngineChannel, EngineStatus } from '@shared/api'
import { create } from 'zustand'
import { dateInSentence } from '@shared/ui/common/date-text'

export const CHANNELS = [
  { value: 'stable', label: 'Stable' },
  { value: 'preview', label: 'Preview' },
] as const

interface EngineVersionsState {
  /** Null until the backend has answered. */
  status: EngineStatus | null
  /** What is being done now. Nothing else can start until it has ended. */
  busy: string | null
  load: () => Promise<void>
  check: () => Promise<void>
  installUpdate: () => Promise<void>
  goBack: (name: EngineStatus['engines'][number]['name']) => Promise<void>
  changeChannel: (channel: EngineChannel) => Promise<void>
}

/** The state of one opened Settings page, so each page makes its own. */
export const createEngineVersions = () =>
  create<EngineVersionsState>((set, get) => {
    const run = async (busy: string, action: () => Promise<EngineStatus>) => {
      set({ busy })
      try {
        set({ status: await action() })
      } finally {
        set({ busy: null })
      }
    }
    const check = () => run('Checking for updates', () => grabmux.checkEngines())
    return {
      status: null,
      busy: null,
      check,
      load: async () => {
        const status = await grabmux.getEngines()
        set({ status })
        // The check at the start is still running, so wait for its answer.
        if (status.isChecking) await check()
      },
      installUpdate: () => run('Installing and testing the update', () => grabmux.installEngines()),
      goBack: (name) => run('Changing the version', () => grabmux.usePreviousEngine({ name })),
      changeChannel: async (channel) => {
        const { busy, status } = get()
        if (busy !== null || channel === status?.channel) return
        const text =
          channel === 'preview' ? 'Installing and testing the preview' : 'Changing the version'
        await run(text, () => grabmux.useEngineChannel({ channel }))
      },
    }
  })

export const hasEngineUpdate = (status: EngineStatus | null): boolean =>
  status?.engines.some(({ update }) => update !== null) ?? false

export function engineSummary(status: EngineStatus): string {
  if (status.problem) return status.problem
  if (status.checkedAt === null) return 'Not checked for updates yet.'
  const current = hasEngineUpdate(status) ? '' : 'Up to date. '
  return `${current}Last checked ${dateInSentence(status.checkedAt)}.`
}
