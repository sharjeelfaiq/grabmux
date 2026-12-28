import { SPONSOR_NAMES, sponsorKindSchema, type SponsorWish } from '@shared/facts/parts/sponsors'
import { create } from 'zustand'
import { useAppStore } from '@shared/ui/app/app-store'
import { changeInTurn } from './settings-in-turn'

export const SPONSOR_WISHES: { value: SponsorWish; label: string }[] = [
  { value: 'off', label: 'Leave them in' },
  { value: 'mark', label: 'Mark as chapters' },
  { value: 'remove', label: 'Remove' },
]

export const SPONSORS_NOTE =
  'Viewers mark advertising and other parts in videos of YouTube. Grabmux can write them into the file as chapters, or leave them out. Nothing is converted for that, so a cut can be off by a few seconds.'

/** Shown before SponsorBlock is asked for the first time. */
export const SPONSOR_NOTICE = {
  text: 'For this, Grabmux asks SponsorBlock, a free service at sponsor.ajay.app, about each YouTube video that you open or save. It sends the first four characters of a code made from the video ID. Many videos share them, so SponsorBlock does not learn which one is yours. Like every server, it sees your internet address.',
  yes: 'Ask SponsorBlock',
  no: 'Leave it off',
}

/** The licence of the data asks for it. */
export const SPONSOR_CREDIT =
  'Uses SponsorBlock data from sponsor.ajay.app, under the licence CC BY-NC-SA 4.0.'

interface SponsorSettings {
  /** What the user wants, as long as the notice waits for an answer. */
  asked: SponsorWish | null
  choose: (sponsorParts: SponsorWish) => void
  agree: () => Promise<void>
  decline: () => void
}

export const useSponsorSettings = create<SponsorSettings>((set, get) => ({
  asked: null,
  choose: (sponsorParts) => {
    const { settings, setSponsors } = useAppStore.getState()
    if (sponsorParts !== 'off' && !settings?.sponsorNoticeRead) return set({ asked: sponsorParts })
    set({ asked: null })
    void setSponsors({ sponsorParts })
  },
  agree: async () => {
    const { asked } = get()
    if (!asked) return
    await useAppStore.getState().setSponsors({ sponsorParts: asked, sponsorNoticeRead: true })
    set({ asked: null })
  },
  decline: () => set({ asked: null }),
}))

/** Which parts count. Nothing to choose as long as they are left in. */
export function useSponsorKinds() {
  const { settings, setSponsors } = useAppStore()
  if (!settings || settings.sponsorParts === 'off') return []
  const chosen = settings.sponsorKinds
  return sponsorKindSchema.options.map((kind) => {
    const isChosen = chosen.includes(kind)
    return {
      ...{ kind, name: SPONSOR_NAMES[kind], isChosen },
      toggle: () =>
        void changeInTurn(({ sponsorKinds }) => {
          const others = sponsorKinds.filter((one) => one !== kind)
          return setSponsors({ sponsorKinds: isChosen ? others : [...others, kind] })
        }),
    }
  })
}
