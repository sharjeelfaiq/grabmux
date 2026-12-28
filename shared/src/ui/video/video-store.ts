import '@shared/ui/common/grabmux'
import type { DetailsReply, KeptList, Video } from '@shared/api'
import type { Failure } from '@shared/facts/problems/failures'
import { readListLink } from '@shared/facts/lists/list-link'
import { isLivePage } from '@shared/facts/sites/live-page'
import { linkTo, readSeveralLinks, type SeveralLinks } from '@shared/facts/sites/video-link'
import { wordsIn } from '@shared/facts/search/search'
import { isStory, isUntested, siteOf } from '@shared/facts/sites/sites'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { installFix } from '@shared/ui/problems/failure-step'
import { loadPicture } from '@shared/ui/common/picture'
import { asOne } from '@shared/ui/sites/post'
import { choicesAgain } from './choices-again'
import {
  chosenIn,
  createChoices,
  startingChoices,
  usualSubtitlesIn,
  type Choices,
  type DownloadChoice,
} from './choices'
import { usualPieces } from '@shared/ui/sites/link-offer'
import { checkPasted } from '@shared/ui/sites/untested'
import { stateOf, type VideoState } from './video-state'

export type { DownloadChoice } from './choices'

interface VideoStore extends Choices {
  link: string
  state: VideoState
  /** Half-typed links are not complained about until the user is done. */
  changeLink: (link: string, isDone: boolean) => void
  /** The user left the field, so an unfinished link is now a wrong one. */
  leaveLink: () => void
  pasteLink: () => Promise<void>
  /** What the user has pasted last. */
  pasted: { links: 'one' | 'several' } | null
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
  /** The user wants to try the page on a site that nobody tested. */
  tryUntested: () => void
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
  /** The page on an untested site that the user wants to try, or tried before. */
  let agreed: string | undefined

  const read = async (link: string, how?: Parameters<typeof grabmux.readDetails>[1]) => {
    useAppStore.getState().openPage('home')
    const turn = ++newest
    const check = checkPasted(link)
    const isOther = check.ok && isUntested(check.id)
    if (isOther && check.id !== agreed) {
      return set({ state: { status: 'untested', site: siteOf(check.id) } })
    }
    if (check.ok && isStory(check.id) && !useAppStore.getState().settings?.storyNoticeRead) {
      return set({ state: { status: 'before-story' } })
    }
    set({ state: { status: 'loading' } })
    const reply = await grabmux
      .readDetails(link, isOther ? { ...how, isUntested: true } : how)
      .catch((): DetailsReply => ({ status: 'failed', failure: { kind: 'unknown', log: null } }))
    if (turn !== newest) return
    if (reply.status === 'list') return get().changeLink(reply.link, true)
    const videosOfChannel = readListLink(link)
    if (reply.status === 'failed' && reply.failure.kind === 'not-live' && videosOfChannel) {
      return set({ state: { status: 'list', list: videosOfChannel } })
    }
    const state = stateOf(reply)
    const videos = videosOf(state)
    const parts = videos.map(({ id }) => id)
    set({
      state,
      parts,
      ...startingChoices(null, videos.length > 1 ? { sound: asOne(videos) } : { video: videos[0] }),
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
    pasted: null,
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
      const check = checkPasted(link)
      // Some names can go on, like that of a channel, so they open only when the user has typed all.
      if (check.ok && (isDone || !(isLivePage(check.id) || isUntested(check.id)))) {
        const previous = checkPasted(before)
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
      if (!found) {
        if (checkPasted(text.trim()).ok) set({ pasted: { links: 'one' } })
        return false
      }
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
        pasted: { links: 'several' },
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

    tryUntested: () => {
      agreed = nameOf(get().link)
      void read(get().link)
    },

    readWithoutSignIn: () => void read(get().link, { withoutSignIn: true }),

    readWithPassword: (password) => void read(get().link, { password }),

    openVideo: async (videoId, choice) => {
      const link = linkTo(videoId)
      agreed = nameOf(link)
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
      agreed = nameOf(linkTo(video.id))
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

const nameOf = (link: string): string | undefined => {
  const check = checkPasted(link)
  return check.ok ? check.id : undefined
}

/** What the page offers to save. */
export const videosOf = (state: VideoState): Video[] =>
  state.status === 'ready' ? (state.post?.videos ?? [state.video]) : []

/** What the user has chosen for the video on the page. */
export function currentChoice(): DownloadChoice {
  const store = useVideoStore.getState()
  const videos = videosOf(store.state)
  const [first, ...others] = videos
  // The photos of a story have no choices.
  const choice = chosenIn(store, videos.find(({ isPhoto }) => !isPhoto) ?? first)
  if (others.length === 0) return choice
  // Several videos have no name and no subtitles in common, only languages.
  const subtitles = usualSubtitlesIn(choice)
  const quality = { ...choice.quality, name: undefined }
  return { ...choice, quality, ...(subtitles && { subtitles }) }
}
