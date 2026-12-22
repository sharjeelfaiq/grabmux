import type { DetailsReply, Video } from '@shared/api'
import { checkVideoLink } from '@shared/video-link'
import type { QualityChoice } from '@shared/quality'
import { create } from 'zustand'
import { useAppStore } from './app-store'

export type VideoState =
  | { status: 'empty' }
  | { status: 'rejected'; message: string }
  | { status: 'loading' }
  | { status: 'ready'; video: Video }
  | { status: 'failed'; title: string; message: string; canRetry: boolean }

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
}

const NOT_SUPPORTED = {
  live: 'This is a live stream. Grabmux cannot save live streams.',
  upcoming: 'This video has not started yet. Try again after it has been published.',
  drm: 'This video is protected by DRM, which Grabmux does not support.',
}

export const useVideoStore = create<VideoStore>((set, get) => {
  // Only the answer to the newest link may be shown.
  let newest = 0

  const read = async (link: string) => {
    const turn = ++newest
    set({ state: { status: 'loading' } })
    const reply = await window.grabmux
      .readDetails(link)
      .catch((): DetailsReply => ({ status: 'failed', output: '' }))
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
    case 'not-supported':
      return {
        status: 'failed',
        title: 'This video cannot be saved',
        message: NOT_SUPPORTED[reply.reason],
        canRetry: reply.reason === 'upcoming',
      }
    case 'failed':
      return {
        status: 'failed',
        title: 'The video could not be read',
        message: 'Check your internet connection, and that the video opens in your browser.',
        canRetry: true,
      }
    case 'replaced':
      return { status: 'loading' }
  }
}
