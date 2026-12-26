import './grabmux'
import type { DetailsReply, KeptList, Post, Video } from '@shared/api'
import type { Failure } from '@shared/failures'
import { readListLink, type ListLink } from '@shared/list-link'
import { isLivePage } from '@shared/live'
import { checkVideoLink, linkTo, readSeveralLinks, type SeveralLinks } from '@shared/video-link'
import { wordsIn } from '@shared/search'
import { isStory } from '@shared/sites'
import { create } from 'zustand'
import { useAppStore } from './app-store'
import { installFix } from './failure-step'
import { loadPicture } from './picture'
import { choicesAgain } from './choices-again'
import {
  chosenIn,
  createChoices,
  startingChoices,
  usualSubtitlesIn,
  type Choices,
  type DownloadChoice,
} from './choices'
import { usualPieces } from './link-offer'

export type VideoState =
  | { status: 'empty' }
  | { status: 'rejected'; message: string }
  /** Opening a story can be seen by others, so the user is told before the first one. */
  | { status: 'before-story' }
  | { status: 'loading'; isUpdating?: boolean }
  | { status: 'ready'; video: Video; post?: Post }
  /** The link opens a list of videos, see list-store.ts. */
  | { status: 'list'; list: ListLink; kept?: KeptList }
  /** The results of a search, see search-store.ts. */
  | { status: 'search' }
  /** The user pasted several links, which can only go to the queue. */
  | { status: 'several'; found: SeveralLinks }
  | {
      status: 'failed'
      failure: Failure
      /** Why the update was not installed. */ problem?: string
    }

export type { DownloadChoice } from './choices'

interface VideoStore extends Choices {
  link: string
  state: VideoState
  /** Half-typed links are not complained about until the user is done. */
  changeLink: (link: string, isDone: boolean) => void
  /** The user left the field, so an unfinished link is now a wrong one. */
  leaveLink: () => void
  pasteLink: () => Promise<void>
  /** Takes over pasted text with several links. False for everything else. */
  pasteSeveral: (text: string) => boolean
  /** Shows the links of a file, or a sentence about what is wrong with it. */
  showLinks: (found: SeveralLinks | string) => void
  /** The videos of a post that the user wants, by their names. At first, all of them. */
  parts: string[]
  choosePart: (id: string, isWanted: boolean) => void
  /** The user does not want the pasted links again that were saved before. */
  leavesOutSaved: boolean
  leaveOutSaved: (leavesOutSaved: boolean) => void
  readAgain: () => void
  /** The user has read who may see that a story was opened. */
  openStory: () => Promise<void>
  /** Reads this video once more as a guest. The sign-in stays saved. */
  readWithoutSignIn: () => void
  /** Reads this video with its password, which is not kept. */
  readWithPassword: (password: string) => void
  /** Shows a video whose download goes on. Answers with nothing if it is not shown any more. */
  openVideo: (videoId: string, choice: DownloadChoice) => Promise<Video | null>
  /** Shows the new videos of a list that the user keeps. */
  showNew: (kept: KeptList) => void
  /** Shows the results of a search for these words. */
  showSearch: (words: string) => void
  /** Goes back to a video whose details are already known. */
  showVideo: (video: Video, choice: DownloadChoice) => void
  /** Installs the engine update or the preview that was offered, then reads the video once more. */
  updateAndRead: (failure: Failure) => Promise<void>
}

export const useVideoStore = create<VideoStore>((set, get) => {
  // Only the answer to the newest link may be shown.
  let newest = 0

  const read = async (link: string, how?: Parameters<typeof grabmux.readDetails>[1]) => {
    useAppStore.getState().openPage('home')
    const turn = ++newest
    const check = checkVideoLink(link)
    if (check.ok && isStory(check.id) && !useAppStore.getState().settings?.storyNoticeRead) {
      return set({ state: { status: 'before-story' } })
    }
    set({ state: { status: 'loading' } })
    const reply = await grabmux
      .readDetails(link, how)
      .catch((): DetailsReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
    if (turn !== newest) return
    if (reply.status === 'list') return get().changeLink(reply.link, true)
    const videosOfChannel = readListLink(link)
    if (reply.status === 'failed' && reply.failure.kind === 'not-live' && videosOfChannel) {
      return set({ state: { status: 'list', list: videosOfChannel } })
    }
    const state = describe(reply)
    const videos = videosOf(state)
    const parts = videos.map(({ id }) => id)
    set({
      state,
      parts,
      ...startingChoices(null, videos.length > 1 ? { sound: videos[0] } : { video: videos[0] }),
      pieces: usualPieces(videos.length === 1 ? videos[0] : undefined),
    })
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
    ...createChoices(set, get),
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

    changeLink: (link, isDone) => {
      const { link: before, state } = get()
      set({ link })
      const check = checkVideoLink(link)
      // A name of a channel can go on, so its stream opens only when the user has typed all of it.
      if (check.ok && (isDone || !isLivePage(check.id))) {
        const previous = checkVideoLink(before)
        const isSame = previous.ok && previous.id === check.id
        const isRetry = isDone && state.status === 'failed'
        if (!isSame || state.status === 'empty' || isRetry) void read(link)
        return
      }
      newest++
      // The backend stops reading the previous video when it gets another link.
      if (state.status === 'loading') void grabmux.readDetails(link).catch(() => undefined)
      const list = readListLink(link)
      if (list && (isDone || list.kind === 'playlist')) {
        useAppStore.getState().openPage('home')
        if (state.status !== 'list' || state.list.url !== list.url) {
          set({ state: { status: 'list', list } })
        }
        return
      }
      // For words, the field offers a search in place of a complaint.
      const isFine = check.ok || check.problem === 'empty' || wordsIn(link) !== undefined
      set({
        state:
          isDone && !isFine ? { status: 'rejected', message: check.message } : { status: 'empty' },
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
        get().showLinks(found)
      }
      return true
    },

    showLinks: (found) => {
      // Also stops the reading of an earlier link.
      get().changeLink('', true)
      useAppStore.getState().openPage('home')
      if (typeof found === 'string') return set({ state: { status: 'rejected', message: found } })
      set({
        state: { status: 'several', found },
        // Someone who keeps a list in a file wants only what is new in it.
        leavesOutSaved: found.file !== undefined,
        ...startingChoices(null),
      })
    },

    leavesOutSaved: false,
    leaveOutSaved: (leavesOutSaved) => set({ leavesOutSaved }),

    readAgain: () => void read(get().link),

    openStory: async () => {
      const { link } = get()
      await useAppStore.getState().confirmStoryNotice()
      if (get().link === link) await read(link)
    },

    readWithoutSignIn: () => void read(get().link, { withoutSignIn: true }),

    readWithPassword: (password) => void read(get().link, { password }),

    openVideo: async (videoId, choice) => {
      const link = linkTo(videoId)
      set({ link })
      await read(link, { goesOn: true })
      const { link: current, state } = get()
      if (current !== link || state.status !== 'ready') return null
      const video = videosOf(state).find(({ id }) => id === videoId) ?? state.video
      set(choicesAgain(choice, video))
      return video
    },

    showNew: (kept) => {
      const list = readListLink(kept.link)
      get().changeLink('', true)
      if (list) set({ state: { status: 'list', list, kept } })
    },

    showSearch: (words) => {
      // Also stops the reading of a result that was opened.
      get().changeLink(words, true)
      useAppStore.getState().openPage('home')
      set({ state: { status: 'search' } })
    },

    showVideo: (video, choice) => {
      newest++
      useAppStore.getState().openPage('home')
      const state = { status: 'ready', video } as const
      set({ link: linkTo(video.id), state, parts: [video.id], ...choicesAgain(choice, video) })
    },

    updateAndRead: async (failure) => {
      const turn = ++newest
      set({ state: { status: 'loading', isUpdating: true } })
      const problem = await installFix(failure)
      if (turn !== newest) return
      if (problem === null) return read(get().link)
      set({ state: { status: 'failed', failure, problem } })
    },
  }
})

/** What the page offers to save. */
export const videosOf = (state: VideoState): Video[] =>
  state.status === 'ready' ? (state.post?.videos ?? [state.video]) : []

/** What the user has chosen for the video on the page. */
export function currentChoice(): DownloadChoice {
  const store = useVideoStore.getState()
  const [video, ...others] = videosOf(store.state)
  const choice = chosenIn(store, video)
  // Several videos have no subtitles in common, only languages.
  const subtitles = others.length > 0 ? usualSubtitlesIn(choice) : null
  return subtitles ? { ...choice, subtitles } : choice
}

function describe(reply: Exclude<DetailsReply, { status: 'list' }>): VideoState {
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
