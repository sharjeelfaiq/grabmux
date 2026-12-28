import type { BackupContent } from '@shared/api'
import { withOthers } from '@shared/facts/video/preset'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { dateInSentence } from '@shared/ui/common/date-text'
import { useHistoryStore } from '@shared/ui/saved/history-store'

interface BackupStore {
  /** While a file is written or read. */
  isBusy: boolean
  /** What the chosen file contains, until the user has answered. */
  opened: BackupContent | null
  withVideos: boolean
  withSettings: boolean
  /** What happened. */
  message: string | null
  problem: string | null
  save: () => Promise<void>
  open: () => Promise<void>
  choose: (change: Partial<Pick<BackupStore, 'withVideos' | 'withSettings'>>) => void
  add: () => Promise<void>
  close: () => void
}

const NOT_DONE = 'This did not work. Try again.'

const countText = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`
const videosText = (count: number) => countText(count, 'saved video')

export const useBackupStore = create<BackupStore>((set, get) => {
  const work = async (ask: () => Promise<Partial<BackupStore>>) => {
    if (get().isBusy) return
    set({ isBusy: true, message: null, problem: null })
    set({ isBusy: false, ...(await ask().catch(() => ({ problem: NOT_DONE }))) })
  }
  return {
    isBusy: false,
    opened: null,
    withVideos: true,
    withSettings: true,
    message: null,
    problem: null,
    save: () =>
      work(async () => {
        const reply = await grabmux.saveBackup()
        if (reply.status === 'failed') return { problem: reply.message }
        if (reply.status === 'closed') return {}
        return {
          message: `The copy is saved. It has ${videosText(reply.videos)}, your settings and your presets.`,
        }
      }),
    open: () =>
      work(async () => {
        const reply = await grabmux.openBackup()
        if (reply.status === 'refused') return { problem: reply.message }
        if (reply.status === 'closed') return {}
        return { opened: reply, withVideos: backupTexts(reply).canAddVideos, withSettings: true }
      }),
    choose: (change) => set(change),
    add: () =>
      work(async () => {
        const { opened, withVideos, withSettings } = get()
        if (!opened) return {}
        const messages: string[] = []
        if (withVideos) {
          const { collections } = opened
          const { added, missing } = await grabmux.addBackupVideos()
          await useHistoryStore.getState().load()
          messages.push(
            `${videosText(added)} added.`,
            collections > 0 ? `Your list has its ${countText(collections, 'collection')} now.` : '',
            missing > 0
              ? `${missing} ${missing === 1 ? 'file is' : 'files are'} not in the save folder yet.`
              : '',
          )
        }
        const { settings, useCopy } = useAppStore.getState()
        if (withSettings && settings) {
          await useCopy({ ...opened.settings, ...withOthers(settings, opened.settings) })
          messages.push('The settings are the ones from the copy.')
        }
        return { opened: null, message: messages.filter(Boolean).join(' ') }
      }),
    close: () => set({ opened: null }),
  }
})

/** What the user reads before anything is added. */
export function backupTexts({
  madeAt,
  system,
  videos,
  known,
  collections,
  settings,
}: BackupContent) {
  const presets = settings.presets?.length ?? 0
  const nothingNew = videos > 0 && known === videos
  return {
    about: `This copy was made on ${system}, ${dateInSentence(madeAt)}.`,
    canAddVideos: videos > known || collections > 0,
    videos: nothingNew
      ? collections > 0
        ? `Add its ${countText(collections, 'collection')}`
        : 'Its saved videos are all in your list already'
      : `Add ${videosText(videos - known)}${collections > 0 ? ` and ${countText(collections, 'collection')}` : ''} to your list`,
    videosNote:
      known > 0 && !nothingNew
        ? `${known} more ${known === 1 ? 'is' : 'are'} in your list already.`
        : undefined,
    settings: `Use its settings${presets > 0 ? ` and ${countText(presets, 'preset')}` : ''}`,
    settingsNote:
      'They replace the settings here, except the save folder. Your own presets stay, unless one of the copy has the same name.',
  }
}

export const BACKUP_NOTE =
  'Saves the list of your saved videos, your collections, your settings and your presets in one file, which Grabmux opens on Windows and on Android. The videos themselves, sign-ins and logs are not in it. Whoever has the file can read the list. Copy the videos into the save folder of the other device yourself.'
