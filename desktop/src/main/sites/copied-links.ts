import type { CopiedLinks } from '@shared/api'
import { cleanLink } from '@shared/facts/sites/video-link'

/** Answers with what is on the clipboard, but only once for each text. */
export function newCopies(read: () => Promise<string>): () => Promise<string | null> {
  let last = ''
  return async () => {
    const text = await read()
    if (!text || text === last) return null
    last = text
    return text
  }
}

/** What Windows shows about it. */
export const COPIED_NOTICE = {
  title: 'You copied a video link',
  body: 'Click here to save the video with Grabmux.',
  moment: 'A video link was copied',
} as const

const LOOK_EVERY_MS = 1000

/**
 * Tells about a video link as soon as it is copied, while another window is in front. Windows has
 * no message for programs like this one, so it looks every second, and only when the user wants it.
 */
export function createCopyWatch(
  read: () => Promise<string>,
  isInFront: () => boolean,
  tell: (link: string) => void,
): (choice: CopiedLinks) => void {
  let timer: ReturnType<typeof setInterval> | undefined
  return (choice) => {
    if ((choice === 'notify') === Boolean(timer)) return
    clearInterval(timer)
    timer = undefined
    if (choice !== 'notify') return
    const next = newCopies(read)
    const look = async (isNews: boolean) => {
      const text = await next()
      const link = text && cleanLink(text)
      if (isNews && link && !isInFront()) tell(link)
    }
    // What was copied before is not news.
    void look(false).catch(() => undefined)
    // Another program may be using the clipboard. Then the next look finds the link.
    timer = setInterval(() => void look(true).catch(() => undefined), LOOK_EVERY_MS)
  }
}
