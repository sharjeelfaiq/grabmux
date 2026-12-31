import '@shared/ui/common/grabmux'
import type { EngineChannel, EngineStatus } from '@shared/api'
import { create } from 'zustand'
import { formatBytes } from '@shared/common/format-bytes'
import { useAppStore } from '@shared/ui/app/app-store'
import { dateInSentence, dayInSentence } from '@shared/ui/common/date-text'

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
  /** Lets Grabmux do all this without asking, or not any more. */
  changeRenewal: (renewsItself: boolean) => Promise<void>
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
      changeRenewal: async (renewsItself) => {
        await useAppStore.getState().setRenewal({ renewsItself })
        // What is there already is renewed at once.
        if (renewsItself && get().busy === null) await check()
      },
    }
  })

export const hasEngineUpdate = (status: EngineStatus | null): boolean =>
  status?.engines.some(({ update }) => update !== null) ?? false

/** What the switch does, with what it can cost. */
export function renewalNote(status: EngineStatus | null): string {
  const isWindows = status?.engines.some(({ name }) => name === 'deno')
  const names = isWindows
    ? 'yt-dlp and Deno, the programs that download,'
    : 'yt-dlp, the program that downloads,'
  const size = status?.bytes ? ` This loads up to ${formatBytes(status.bytes)} each time.` : ''
  return `Grabmux then renews ${names} without asking, and tries failed videos once more.${size} Grabmux itself still asks before each update.`
}

/** What happened without the user. */
export const renewedLines = (status: EngineStatus | null): string[] =>
  (status?.renewed ?? []).map(({ name, version, at, isBad }) => {
    const program = name === 'deno' ? 'Deno' : name
    if (!isBad) return `${program} was renewed ${dayInSentence(at)}.`
    return `Version ${version}${name === 'deno' ? ' of Deno' : ''} did not work here, so the one before stays.`
  })

export function engineSummary(status: EngineStatus): string {
  if (status.problem) return status.problem
  if (status.checkedAt === null) return 'Not checked for updates yet.'
  const current = hasEngineUpdate(status) ? '' : 'Up to date. '
  return `${current}Last checked ${dateInSentence(status.checkedAt)}.`
}
