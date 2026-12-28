import '@shared/ui/common/grabmux'
import type { KeptList } from '@shared/api'
import {
  CHANNEL_TABS,
  tabIn,
  tabLink,
  type ChannelTab,
  type ListLink,
} from '@shared/facts/lists/list-link'
import { create } from 'zustand'
import { useListStore } from './list-store'

export const TAB_NAMES: Record<ChannelTab, string> = {
  videos: 'Videos',
  shorts: 'Shorts',
  streams: 'Live',
  playlists: 'Playlists',
}

/** What the panel for lists shows. */
export interface OpenedList {
  list: ListLink
  /** Only the new videos of a list that the user keeps. */
  kept?: KeptList
}

interface ChannelStore {
  /** What the channel is called, once it is known. */
  name: string | null
  /** The parts that the channel has, as far as they are known. */
  tabs: { value: ChannelTab; label: string }[]
  tab: ChannelTab | null
  /** A playlist of the channel is open. */
  isInPlaylist: boolean
  /**
   * Opens a playlist, or the first part of a channel that has something. Of a list that the user
   * keeps, only the new videos.
   */
  open: (opened: OpenedList) => Promise<void>
  choose: (tab: ChannelTab) => Promise<void>
  openPlaylist: (link: string) => Promise<void>
  close: () => void
}

const NOTHING = { name: null, tabs: [], tab: null, isInPlaylist: false }

/** The channel around the list that is shown. For a playlist by itself it knows nothing. */
export const useChannelStore = create<ChannelStore>((set, get) => {
  let newest = 0
  let channel: ListLink | undefined

  const show = (known: ReadonlySet<ChannelTab>) => {
    const tabs = CHANNEL_TABS.filter((tab) => known.has(tab))
    set({ tabs: tabs.map((value) => ({ value, label: TAB_NAMES[value] })) })
  }

  return {
    ...NOTHING,
    open: async ({ list, kept }) => {
      const turn = ++newest
      set(NOTHING)
      channel = list.kind === 'channel' && !kept ? list : undefined
      if (!channel) return void (await useListStore.getState().open(list.url, kept))

      const wanted = tabIn(list) ?? 'videos'
      const known = new Set<ChannelTab>(['videos', wanted])
      set({ tab: wanted })
      const others = grabmux
        .channelTabs({ link: list.url })
        .catch((): ChannelTab[] => [])
        .then((found) => {
          if (turn !== newest) return []
          found.forEach((tab) => known.add(tab))
          show(known)
          return found
        })
      if (await useListStore.getState().open(tabLink(list, wanted))) return
      const [first] = (await others).filter((tab) => tab !== wanted)
      if (turn !== newest) return
      known.delete(wanted)
      show(known)
      if (first) return get().choose(first)
      // Without any part, yt-dlp still knows the name, and the uploads of an artist.
      set({ tab: null, tabs: [] })
      await useListStore.getState().open(tabLink(list))
    },
    choose: async (tab) => {
      if (!channel) return
      set({ tab, isInPlaylist: false })
      if (await useListStore.getState().open(tabLink(channel, tab))) return
      const tabs = get().tabs.filter(({ value }) => value !== tab)
      set({ tabs })
      if (tabs[0]) await get().choose(tabs[0].value)
    },
    openPlaylist: async (link) => {
      set({ isInPlaylist: true })
      await useListStore.getState().open(link)
    },
    close: () => {
      newest++
      channel = undefined
      set(NOTHING)
      useListStore.getState().close()
    },
  }
})

// The name stays while another part is read.
useListStore.subscribe(({ facts, of }) => {
  if (facts && of === 'channel') useChannelStore.setState({ name: facts.title })
})
