import './grabmux'
import type { DetailsReply, Post, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import { checkVideoLink, linkTo, readSeveralLinks, type SeveralLinks } from '@shared/video-link'
import {
  DEFAULT_CONTAINER,
  withAvailableSound,
  withContainer,
  type Container,
  type QualityChoice,
} from '@shared/quality'
import type { SubtitleChoice } from '@shared/subtitles'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { loadPicture } from './picture'

export type VideoState =
  | { status: 'empty' }
  | { status: 'rejected'; message: string }
  | { status: 'loading'; isUpdating?: boolean }
  | { status: 'ready'; video: Video; post?: Post }
  /** The user pasted a list, which can only go to the queue. */
  | { status: 'several'; found: SeveralLinks }
  | {
      status: 'failed'
      failure: Failure
      /** Why the update was not installed. */ problem?: string
    }

export interface DownloadChoice {
  quality: QualityChoice
  subtitles?: SubtitleChoice
}

interface VideoStore {
  link: string
  state: VideoState
  quality: QualityChoice
  chooseQuality: (quality: QualityChoice) => void
  /** The file type, for the qualities that do not have a fixed one. */
  container: Container
  chooseContainer: (container: Container) => void
  /** The chosen subtitles. */
  languages: string[]
  embedSubtitles: boolean
  chooseLanguage: (id: string, isWanted: boolean) => void
  chooseEmbed: (embed: boolean) => void
  /** Half-typed links are not complained about until the user is done. */
  changeLink: (link: string, isDone: boolean) => void
  /** The user left the field, so an unfinished link is now a wrong one. */
  leaveLink: () => void
  pasteLink: () => Promise<void>
  /** Takes over pasted text with several links. False for everything else. */
  pasteSeveral: (text: string) => boolean
  /** The videos of a post that the user wants, by their names. At first, all of them. */
  parts: string[]
  choosePart: (id: string, isWanted: boolean) => void
  readAgain: () => void
  /** Reads this video once more as a guest. The sign-in stays saved. */
  readWithoutSignIn: () => void
  /** Reads a video that was chosen before. Answers with nothing if it is not shown any more. */
  openVideo: (videoId: string, choice: DownloadChoice) => Promise<Video | null>
  /** Goes back to a video whose details are already known. */
  showVideo: (video: Video, choice: DownloadChoice) => void
  /** Installs the engine update or the preview that was offered, then reads the video once more. */
  updateAndRead: (failure: Failure) => Promise<void>
}

export const useVideoStore = create<VideoStore>((set, get) => {
  // Only the answer to the newest link may be shown.
  let newest = 0

  const read = async (link: string, withoutSignIn?: boolean) => {
    const turn = ++newest
    set({ state: { status: 'loading' } })
    const reply = await grabmux
      .readDetails(link, withoutSignIn)
      .catch((): DetailsReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
    if (turn !== newest) return
    const state = describe(reply)
    const videos = videosOf(state)
    const parts = videos.map(({ id }) => id)
    set({ state, parts, quality: startingQuality(state), container: defaultContainer() })
    set({ languages: [] })
    for (const video of videos) if (!video.thumbnailUrl) void addPicture(video)
  }

  /** Most sites give their pictures only to Grabmux itself, and the page can go on without one. */
  const addPicture = async (video: Video) => {
    const thumbnailUrl = await loadPicture(video.id)
    const { state } = get()
    if (!thumbnailUrl || state.status !== 'ready') return
    const add = (one: Video) => (one.id === video.id ? { ...one, thumbnailUrl } : one)
    const { post } = state
    const withPictures = post && { post: { ...post, videos: post.videos.map(add) } }
    set({ state: { ...state, video: add(state.video), ...withPictures } })
  }

  return {
    link: '',
    state: { status: 'empty' },
    quality: { kind: 'best' },
    chooseQuality: (quality) => set({ quality }),
    container: DEFAULT_CONTAINER,
    chooseContainer: (container) => set({ container }),
    languages: [],
    embedSubtitles: false,
    parts: [],
    choosePart: (id, isWanted) => {
      const { state, parts } = get()
      const wanted = (one: string) => (one === id ? isWanted : parts.includes(one))
      // In the order of the post.
      set({
        parts: videosOf(state)
          .map(({ id }) => id)
          .filter(wanted),
      })
    },
    chooseLanguage: (id, isWanted) => {
      const others = get().languages.filter((language) => language !== id)
      set({ languages: isWanted ? [...others, id] : others })
    },
    chooseEmbed: (embedSubtitles) => set({ embedSubtitles }),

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
      if (state.status === 'loading') void grabmux.readDetails(link).catch(() => undefined)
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

    pasteLink: async () => {
      const text = await grabmux.readClipboard()
      if (!get().pasteSeveral(text)) get().changeLink(text.trim(), true)
    },

    pasteSeveral: (text) => {
      const found = readSeveralLinks(text)
      if (!found) return false
      const [only, ...others] = found.links
      if (only && others.length === 0 && found.refused.length === 0) {
        // The same link twice is one link.
        get().changeLink(only, true)
      } else {
        // Also stops the reading of an earlier link.
        get().changeLink('', true)
        set({ state: { status: 'several', found } })
      }
      return true
    },

    readAgain: () => void read(get().link),

    readWithoutSignIn: () => void read(get().link, true),

    openVideo: async (videoId, choice) => {
      const link = linkTo(videoId)
      set({ link })
      await read(link)
      const { link: current, state } = get()
      if (current !== link || state.status !== 'ready') return null
      set(toState(choice))
      return videosOf(state).find(({ id }) => id === videoId) ?? state.video
    },

    showVideo: (video, choice) => {
      newest++
      const state = { status: 'ready', video } as const
      set({ link: linkTo(video.id), state, parts: [video.id], ...toState(choice) })
    },

    updateAndRead: async (failure) => {
      const turn = ++newest
      set({ state: { status: 'loading', isUpdating: true } })
      const install = () =>
        failure.engineUpdate === 'preview'
          ? grabmux.useEngineChannel({ channel: 'preview' })
          : grabmux.installEngines()
      const status = await install().catch(() => null)
      if (turn !== newest) return
      if (status && !status.problem) return read(get().link)
      const problem = status?.problem ?? 'The update could not be installed.'
      set({ state: { status: 'failed', failure, problem } })
    },
  }
})

/** What the page offers to save. */
export const videosOf = (state: VideoState): Video[] =>
  state.status === 'ready' ? (state.post?.videos ?? [state.video]) : []

/** What the user has chosen for the video on the page. */
export function currentChoice(): DownloadChoice {
  const { quality, container, languages, embedSubtitles: embed } = useVideoStore.getState()
  const subtitles = languages.length > 0 && { subtitles: { languages, embed } }
  return { quality: withContainer(quality, container), ...subtitles }
}

const toState = ({ quality, subtitles }: DownloadChoice) => ({
  quality,
  container: ('container' in quality && quality.container) || defaultContainer(),
  languages: subtitles?.languages ?? [],
  ...(subtitles && { embedSubtitles: subtitles.embed }),
})

const defaultContainer = () =>
  useAppStore.getState().settings?.defaultContainer ?? DEFAULT_CONTAINER

/** The quality from Settings, or what replaces it if the video does not have this sound. */
function startingQuality(state: VideoState): QualityChoice {
  const saved = useAppStore.getState().settings?.defaultQuality ?? { kind: 'best' }
  return state.status === 'ready' ? withAvailableSound(saved, state.video) : saved
}

function describe(reply: DetailsReply): VideoState {
  switch (reply.status) {
    case 'ok':
      return { status: 'ready', video: reply.video, post: reply.post }
    case 'rejected':
      return { status: 'rejected', message: reply.message }
    case 'failed':
      return reply
    case 'replaced':
      return { status: 'loading' }
  }
}
