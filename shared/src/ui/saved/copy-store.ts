import '@shared/ui/common/grabmux'
import { create } from 'zustand'

interface CopyStore {
  /** The entry whose link was copied last, and how that went. */
  copied: { id: number; videoId: string; note: string } | null
  copyLink: (item: { id: number; videoId: string }) => Promise<void>
}

export const useCopyStore = create<CopyStore>((set) => ({
  copied: null,
  copyLink: async ({ id, videoId }) => {
    const failed = 'The link could not be copied. Try again.'
    const problem = await grabmux.copyLink({ videoId }).catch(() => failed)
    set({ copied: { id, videoId, note: problem ?? 'Link copied' } })
  },
}))
