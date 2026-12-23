import type { DetailsReply, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import { checkVideoLink } from '@shared/video-link'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'

export type VideoState =
  | { status: 'empty' }
  | { status: 'rejected'; message: string }
  | { status: 'loading'; isUpdating?: boolean }
  | { status: 'ready'; video: Video }
  | {
      status: 'failed'
      failure: Failure
      /** Why the update was not installed. */ problem?: string
    }

interface VideoStore {
  link: string
  state: VideoState
  quality: QualityChoice
  chooseQuality: (quality: QualityChoice) => void
  /** Half-typed links are not complained about until the user is done. */
  changeLink: (link: string, isDone: boolean) => void
  /** The user left the field, so an unfinished link is now a wrong one. */
  leaveLink: () => void
  pasteLink: () => Promise<void>
  readAgain: () => void
  /** Goes back to a video whose details are already known. */
  showVideo: (video: Video, quality: QualityChoice) => void
  /** Installs the engine update that was found, then reads the video once more. */
  updateAndRead: (failure: Failure) => Promise<void>
}

export const useVideoStore = create<VideoStore>((set, get) => {
  // Only the answer to the newest link may be shown.
  let newest = 0

  const read = async (link: string) => {
    const turn = ++newest
    set({ state: { status: 'loading' } })
    const reply = await window.grabmux
      .readDetails(link)
      .catch((): DetailsReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
    if (turn !== newest) return
    const state = describe(reply)
    set({ state, quality: startingQuality(state) })
  }

  return {
    link: '',
    state: { status: 'empty' },
    quality: { kind: 'best' },
    chooseQuality: (quality) => set({ quality }),

    changeLink: (link, isDone) => {
      const { link: before, state } = get()
      set({ link })
      const check = checkVideoLink(link)
      if (check.ok) {
        const previous = checkVideoLink(before)
        const isSame = previous.ok && previous.id === check.id
        const isRetry = isDone && state.status === 'failed'
        if (!isSame || state.status === 'empty' || isRetry) void read(link)
        return
      }
      newest++
      // The backend stops reading the previous video when it gets another link.
      if (state.status === 'loading') void window.grabmux.readDetails(link).catch(() => undefined)
      const isEmpty = check.problem === 'empty'
      set({
        state:
          isDone && !isEmpty ? { status: 'rejected', message: check.message } : { status: 'empty' },
      })
    },

    leaveLink: () => {
      const { link, state, changeLink } = get()
      if (state.status === 'empty') changeLink(link, true)
    },

    pasteLink: async () => get().changeLink((await window.grabmux.readClipboard()).trim(), true),

    readAgain: () => void read(get().link),

    showVideo: (video, quality) => {
      newest++
      const link = `https://www.youtube.com/watch?v=${video.id}`
      set({ link, state: { status: 'ready', video }, quality })
    },

    updateAndRead: async (failure) => {
      const turn = ++newest
      set({ state: { status: 'loading', isUpdating: true } })
      const status = await window.grabmux.installEngines().catch(() => null)
      if (turn !== newest) return
      if (status && !status.problem) return read(get().link)
      const problem = status?.problem ?? 'The update could not be installed.'
      set({ state: { status: 'failed', failure, problem } })
    },
  }
})

/** The quality from Settings, or the best one if the video has no separate audio. */
function startingQuality(state: VideoState): QualityChoice {
  const saved = useAppStore.getState().settings?.defaultQuality ?? { kind: 'best' }
  const isMissing = saved.kind === 'audio' && state.status === 'ready' && !state.video.audio
  return isMissing ? { kind: 'best' } : saved
}

function describe(reply: DetailsReply): VideoState {
  switch (reply.status) {
    case 'ok':
      return { status: 'ready', video: reply.video }
    case 'rejected':
      return { status: 'rejected', message: reply.message }
    case 'failed':
      return reply
    case 'replaced':
      return { status: 'loading' }
  }
}
