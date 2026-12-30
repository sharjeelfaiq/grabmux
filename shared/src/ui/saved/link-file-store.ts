import { FUNCTIONS } from '@shared/facts/app/functions'
import type { LinkFileReply, SaveLinksReply } from '@shared/api'
import {
  decodeText,
  MAX_LINK_FILE,
  NOT_READ,
  readLinkFile,
  TOO_LARGE,
} from '@shared/facts/saved/link-file'
import { create } from 'zustand'
import { useVideoStore } from '@shared/ui/video/video-store'

export const LINK_FILE = {
  name: FUNCTIONS.linkFile.name,
  note: 'A text file with one link on each line. Empty lines and lines that begin with # are skipped. You see what was found before anything is added.',
  open: 'Open a file',
  saveQueue: 'Save the queue',
  saveHistory: 'Save the history',
}

interface LinkFileStore {
  isBusy: boolean
  message: string | null
  problem: string | null
  open: () => Promise<void>
  /** One that another app shared. Answers whether there was one. */
  take: () => Promise<boolean>
  /** Files that were dropped on the window. */
  drop: (files: ArrayLike<Pick<File, 'name' | 'size' | 'arrayBuffer'>>) => Promise<void>
  save: (from: 'queue' | 'history') => Promise<void>
}

/** Shows what is in the file, or why it is of no use. */
function show(reply: LinkFileReply): boolean {
  if (reply.status === 'closed') return false
  const found = reply.status === 'ok' ? readLinkFile(reply.name, reply.text) : reply.message
  useVideoStore.getState().showLinks(found)
  return true
}

const told = (reply: SaveLinksReply): Partial<LinkFileStore> => {
  if (reply.status === 'failed') return { problem: reply.message }
  if (reply.status === 'closed') return {}
  return { message: `Saved ${reply.links} ${reply.links === 1 ? 'link' : 'links'}.` }
}

export const useLinkFileStore = create<LinkFileStore>((set, get) => {
  const work = async (ask: () => Promise<Partial<LinkFileStore>>) => {
    if (get().isBusy) return
    set({ isBusy: true, message: null, problem: null })
    set({
      isBusy: false,
      ...(await ask().catch(() => ({ problem: 'This did not work. Try again.' }))),
    })
  }
  return {
    isBusy: false,
    message: null,
    problem: null,
    open: () => work(async () => (show(await grabmux.openLinkFile()), {})),
    take: async () => show(await grabmux.takeLinkFile()),
    drop: async ({ 0: file, length }) => {
      const refuse = (message: string) => show({ status: 'refused', message })
      if (!file) return
      if (length > 1) refuse('Drop one text file at a time.')
      else if (file.size > MAX_LINK_FILE) refuse(TOO_LARGE)
      else {
        const text = await file.arrayBuffer().then(
          (data) => decodeText(new Uint8Array(data)),
          () => null,
        )
        if (text === null) refuse(NOT_READ)
        else show({ status: 'ok', name: file.name, text })
      }
    },
    save: (from) => work(async () => told(await grabmux.saveLinks({ from }))),
  }
})
