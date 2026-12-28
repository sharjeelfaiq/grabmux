import { SYSTEM } from '@platform/system'
import type { LinkFileReply, SaveLinksReply } from '@shared/api'
import { APP_NAME } from '@shared/app-info'
import { MAX_LINK_FILE, NOT_READ, TOO_LARGE, writeLinkFile } from '@shared/facts/saved/link-file'
import { linkTo } from '@shared/facts/sites/video-link'
import { withShownTitle } from '@shared/facts/files/video-name'
import type { BackendOptions, PickedText } from '@shared/backend/options'

/** What a picker or another app gives, as an answer for the page. */
async function answerWith(read: () => Promise<PickedText | null>): Promise<LinkFileReply> {
  try {
    const file = await read()
    if (!file) return { status: 'closed' }
    return { status: 'ok', ...file }
  } catch (error) {
    const isTooLarge = /too large/i.test((error as Error).message)
    return { status: 'refused', message: isTooLarge ? TOO_LARGE : NOT_READ }
  }
}

export const openLinkFile = ({ pickText }: BackendOptions): Promise<LinkFileReply> =>
  answerWith(() => pickText('txt', MAX_LINK_FILE))

export const takeLinkFile = ({ takeSharedText }: BackendOptions): Promise<LinkFileReply> =>
  answerWith(async () => (await takeSharedText?.(MAX_LINK_FILE)) ?? null)

/** Each video once, in the order of the list. */
export async function saveLinks(
  { queue, history, saveText }: BackendOptions,
  from: 'queue' | 'history',
): Promise<SaveLinksReply> {
  const videos =
    from === 'queue'
      ? queue.list().filter(({ state }) => state !== 'done')
      : history.list().map(withShownTitle)
  const links = new Map(
    videos.map(({ videoId, title }) => [linkTo(videoId), title] as const).reverse(),
  )
  if (links.size === 0) return { status: 'failed', message: 'There are no links to save.' }
  const text = writeLinkFile([...links].reverse().map(([url, title]) => ({ url, title })))
  const day = new Date().toISOString().slice(0, 10)
  const name = `${APP_NAME} ${from === 'queue' ? 'queue' : 'saved videos'} ${day}.txt`
  try {
    if (!(await saveText(name, text))) return { status: 'closed' }
    return { status: 'ok', links: links.size }
  } catch {
    return { status: 'failed', message: `${SYSTEM} could not save it there. Choose another place.` }
  }
}
