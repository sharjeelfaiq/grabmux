import '@shared/ui/common/grabmux'
import type { RequestInput, SponsorReply, Video } from '@shared/api'
import { siteOf } from '@shared/facts/sites/sites'
import { describeParts, type SponsorPart, type SponsorWish } from '@shared/facts/parts/sponsors'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import type { Choices } from '@shared/ui/video/choices'
import { partsIn } from './part-choices'
import { useVideoStore } from '@shared/ui/video/video-store'

interface SponsorStore {
  /** The video that was asked about last, and what the user wanted then. */
  about: string
  /** Null until there is an answer. */
  reply: SponsorReply | null
  find: (about: string, video: RequestInput<'sponsors:find'>) => Promise<void>
}

const useSponsorStore = create<SponsorStore>((set, get) => ({
  about: '',
  reply: null,
  find: async (about, video) => {
    set({ about, reply: null })
    const reply = await grabmux
      .findSponsors(video)
      .catch((): SponsorReply => ({ status: 'unreachable' }))
    if (get().about === about) set({ reply })
  },
}))

interface SponsorLine {
  text: string
  action?: string
  choose: () => void
}

/** The line below the video on the page, and what has to be called whenever it is shown. */
export function useSponsorLine(video: Video): { line: SponsorLine | null; look: () => void } {
  const choices = useVideoStore()
  const settings = useAppStore((state) => state.settings)
  const { about, reply, find } = useSponsorStore()
  const { id, durationSeconds } = video
  if (!settings || settings.sponsorParts === 'off' || siteOf(id) !== 'youtube') {
    return { line: null, look: () => undefined }
  }
  const { sponsorParts, sponsorKinds } = settings
  const now = [id, sponsorParts, ...sponsorKinds].join()
  const ask = () => void find(now, { id, durationSeconds })
  const answer = about === now ? reply : null
  return {
    line: sponsorLine(video, choices, answer, sponsorParts, ask),
    look: () => {
      if (about !== now) ask()
    },
  }
}

/** What happens with the marked parts of the video. */
function sponsorLine(
  video: Video,
  choices: Choices,
  reply: SponsorReply | null,
  sponsorParts: SponsorWish,
  again: () => void,
): SponsorLine | null {
  if (!reply) return { text: 'Asking SponsorBlock about this video.', choose: again }
  if (reply.status === 'off') return null
  if (reply.status === 'unreachable') {
    const text =
      'SponsorBlock cannot be reached. If that is still so when the download starts, the whole video is saved.'
    return { text, action: 'Ask again', choose: again }
  }
  const parts = inChosen(reply.parts, video, choices)
  if (parts.length === 0) {
    const text =
      'SponsorBlock knows none of the parts that you chose. Nothing changes for this video.'
    return { text, choose: again }
  }
  const { keepsSponsors, chooseSponsors } = choices
  const isRemoved = sponsorParts === 'remove'
  const found = `SponsorBlock found ${describeParts(parts)}.`
  const plan = keepsSponsors
    ? 'Nothing changes for this video.'
    : isRemoved
      ? 'Grabmux leaves this out. A cut can be off by a few seconds.'
      : 'Grabmux marks this in the chapters of the file.'
  return {
    text: `${found} ${plan}`,
    action: keepsSponsors ? (isRemoved ? 'Leave it out' : 'Mark it') : 'Save it unchanged',
    choose: () => chooseSponsors(!keepsSponsors),
  }
}

/** Only what is in the parts that the user wants to save. */
function inChosen(found: SponsorPart[], video: Video, choices: Choices): SponsorPart[] {
  const { parts } = partsIn(choices, video.durationSeconds)
  if (parts.length === 0) return found
  return parts.flatMap(({ start, end }) =>
    found
      .map((one) => ({
        ...one,
        start: Math.max(one.start, start),
        end: Math.min(one.end, end ?? Infinity),
      }))
      .filter((one) => one.end > one.start),
  )
}
