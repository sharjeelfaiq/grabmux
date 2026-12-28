import '@shared/ui/common/grabmux'
import type { SessionReply } from '@shared/api'
import { SITES, type SignInSite } from '@shared/facts/sites/sites'
import { create } from 'zustand'

/** As in "Use an Instagram sign-in". */
export const signInOf = (site: SignInSite): string =>
  `${site === 'instagram' || site === 'x' ? 'an' : 'a'} ${SITES[site]} sign-in`

/** What both apps say before a sign-in is added. */
export function signInTexts(site: SignInSite) {
  const name = SITES[site]
  const host = `${site}.com`
  const isYouTube = site === 'youtube'
  return {
    host,
    title: `Use ${signInOf(site)}?`,
    warning: `${name} may ban an account that is used this way. Use a spare account, never your main one.`,
    limits: isYouTube
      ? 'Signing in does not always help. Google does not allow signing in inside apps like Grabmux, so you bring the sign-in from'
      : `Signing in does not always help, and private videos stay out also with a sign-in. Grabmux never asks for a password, so you bring the sign-in from`,
    signIn: `Open one private window and sign in to ${host} with the spare account.`,
    /** Google ends a sign-in sooner when such a window shows its other pages. */
    plainPage: isYouTube ? `${host}/robots.txt` : null,
    keeps: `Grabmux uses only the cookies of ${host}. It keeps an encrypted copy on this`,
    sends: `and sends it only to ${name}. You can delete it in Settings.`,
  }
}

export const LAST_STEP =
  'Choose that file here. Grabmux then offers to delete it, because anyone who has it can use the account.'

/** After the sign-in was added. The file is a key to the account. */
export const LEFT_FILE = {
  title: 'Delete the exported file?',
  text: (name: string, device: 'PC' | 'phone') =>
    `The sign-in is saved. The file "${name}" is still on this ${device}, and anyone who has it can use the account.`,
  delete: 'Delete the file',
  keep: 'Keep the file',
}

export const SIGN_INS_NOTE =
  'Grabmux works without an account. It offers a sign-in only after a site has asked for one.'

interface SavedSessions {
  saved: readonly SignInSite[]
  /** The site whose sign-in could not be deleted. */
  failed: SignInSite | null
  load: () => Promise<void>
  remove: (site: SignInSite) => Promise<void>
}

/** The saved sign-ins on one opened Settings page, so each page makes its own. */
export const createSavedSessions = () =>
  create<SavedSessions>((set) => ({
    saved: [],
    failed: null,
    load: async () => set({ saved: (await grabmux.getSession()).saved }),
    remove: async (site) => {
      try {
        set({ saved: (await grabmux.deleteSession({ site })).saved, failed: null })
      } catch {
        set({ failed: site })
      }
    },
  }))

export const addSignIn = (site: SignInSite): Promise<SessionReply | null> =>
  grabmux.addSession({ site }).catch(() => null)

/** Answers with a problem or null. */
export const deleteSignInFile = (): Promise<string | null> =>
  grabmux.deleteSignInFile().catch(() => 'The file could not be deleted. Delete it yourself.')
