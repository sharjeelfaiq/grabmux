import type { Video } from '@shared/api'
import { checkVideoLink } from '@shared/facts/sites/video-link'
import { useAppStore } from '@shared/ui/app/app-store'
import { noteUse } from '@shared/ui/usage/usage-store'
import { useVideoStore } from '@shared/ui/video/video-store'
import { create } from 'zustand'
import engine from '../../../modules/grabmux-engine'
import { showHome } from '../../features/app/place-store'

interface ShareStore {
  /** A link from another app is shown above that app. The rest of Grabmux stays as the user left it. */
  isOpen: boolean
  /** The video of the link, also after it was handed over to the downloads. */
  video: Video | null
  /** What the link itself says. Null when it does not name one video. */
  videoId: string | null
  /** When it was shared. What was saved before that is not this one. */
  since: number
}
const NOTHING: ShareStore = { isOpen: false, video: null, videoId: null, since: 0 }
export const useShareStore = create<ShareStore>(() => NOTHING)
export const useIsShared = () => useShareStore(({ isOpen }) => isOpen)

const NO_LINK = 'What the other app shared has no link to a video in it.'

/** What the app itself showed before, to be shown again. */
let kept: ((goesOn: boolean) => void) | null = null
let newest = 0

function keep(): (goesOn: boolean) => void {
  const video = useVideoStore.getState()
  const { openPage } = useAppStore.getState()
  // Reading a link opens the page with the videos. Here nobody sees that page.
  useAppStore.setState({ openPage: () => undefined })
  const stop = useVideoStore.subscribe(({ state }) => {
    if (state.status === 'ready') useShareStore.setState({ video: state.video })
  })
  return (goesOn) => {
    stop()
    useAppStore.setState({ openPage })
    useShareStore.setState(NOTHING)
    if (goesOn) return
    // Also ends the reading of the shared link.
    useVideoStore.getState().changeLink('', true)
    useVideoStore.setState(video)
    if (video.state.status === 'loading') video.readAgain()
  }
}

function giveBack(goesOn: boolean): void {
  kept?.(goesOn)
  kept = null
}

/** Reads the link in what was shared, if there is one. Answers how to end it. A second link takes the place of the first. */
export function beginShare(link: string | undefined): () => void {
  const mine = ++newest
  kept ??= keep()
  const check = checkVideoLink(link ?? '')
  const videoId = check.ok ? check.id : null
  useShareStore.setState({ isOpen: true, video: null, videoId, since: Date.now() })
  useVideoStore.getState().changeLink('', true)
  if (link) {
    noteUse({ step: 'link', value: 'share' })
    useVideoStore.getState().changeLink(link, true)
  } else useVideoStore.setState({ state: { status: 'rejected', message: NO_LINK } })
  return () => {
    if (mine === newest) giveBack(false)
  }
}

/** The whole app has something of its own to show now. A panel that closes a moment later leaves that alone. */
export const endShare = (): void => giveBack(false)

/** Shows the same in the whole app, with everything that was chosen. False when another link has come meanwhile. */
export async function openWholeApp(): Promise<boolean> {
  // The panel that closes now gives nothing back any more.
  const mine = ++newest
  showHome()
  useAppStore.setState({ page: 'home', settingsLine: null })
  // React Native hangs a panel on the screen that is in front. Drawn sooner, that of the app would go with this one.
  await engine.openFromShare(null)
  if (mine !== newest) return false
  giveBack(true)
  return true
}
