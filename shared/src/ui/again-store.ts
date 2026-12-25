import './grabmux'
import { linkTo } from '@shared/video-link'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { useDownloadStore } from './download-store'
import { useVideoStore } from './video-store'

interface AgainStore {
  /** Asks before another video on the page Download goes away. It says which one that is. */
  asking: { videoId: string; other: string } | null
  /** Shows a video from the history on the page Download, for another quality or format. */
  open: (videoId: string) => void
  confirm: () => void
  decline: () => void
  /** The entry of the history whose link was copied last, and how that went. */
  copied: { id: number; videoId: string; note: string } | null
  copyLink: (item: { id: number; videoId: string }) => Promise<void>
}

export const useAgainStore = create<AgainStore>((set, get) => ({
  asking: null,
  open: (videoId) => {
    const other = otherVideo(videoId)
    if (other) set({ asking: { videoId, other } })
    else show(videoId)
  },
  confirm: () => {
    const { asking } = get()
    set({ asking: null })
    if (asking) show(asking.videoId)
  },
  decline: () => set({ asking: null }),
  copied: null,
  copyLink: async ({ id, videoId }) => {
    const failed = 'The link could not be copied. Try again.'
    const problem = await grabmux.copyLink({ videoId }).catch(() => failed)
    set({ copied: { id, videoId, note: problem ?? 'Link copied' } })
  },
}))

function show(videoId: string): void {
  useDownloadStore.getState().showLink(linkTo(videoId))
  useAppStore.getState().openPage('download')
}

/** What the user has open there and has not saved yet. A download itself goes on. */
function otherVideo(videoId: string): string | null {
  const { download, isAdding } = useDownloadStore.getState()
  if (download.status === 'finished' && !isAdding) return null
  const { link, state } = useVideoStore.getState()
  switch (state.status) {
    case 'ready':
      return state.video.id === videoId ? null : state.video.title
    case 'loading':
      return link === linkTo(videoId) ? null : link
    case 'several':
      return 'A list of links'
    default:
      return null
  }
}
