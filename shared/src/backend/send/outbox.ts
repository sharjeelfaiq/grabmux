import { placeOf, savedSizes } from '@platform/saving'
import { toBase64 } from '@shared/backend/common/base64'
import { isSafeName } from './safe-name'
import type { SendOptions } from './sending'
import { MOST_PICTURES, type Offered } from './wire'
import { FILE_GONE } from '@shared/facts/problems/same-words'
import { shownTitle } from '@shared/facts/files/video-name'

interface Going {
  offered: Offered
  files: string[]
}

/** In letters of Base64. A larger one is left out, and the other device shows none. */
const MOST_PICTURE = 400_000
const NOT_FROM_HERE =
  'This entry came with a copy of another list. Grabmux sends only files that it saved itself.'

/** What this device sends. The page names entries of the history, and never a file. */
export class Outbox {
  items: Going[] = []

  constructor(
    private readonly options: Pick<SendOptions, 'history' | 'pictures' | 'settings' | 'texts'>,
  ) {}

  /** Answers with a problem if nothing can be sent. */
  async load(ids: readonly number[]): Promise<string | null> {
    this.items = []
    const { history, pictures, settings } = this.options
    const { saveFolder } = settings.get()
    const wanted = history.list().filter(({ id }) => ids.includes(id))
    let room = MOST_PICTURES
    for (const video of wanted) {
      if (video.isCopied) continue
      const pieces = video.files ?? [{ title: video.title, file: video.file }]
      const sizes = await savedSizes(pieces.map(({ file }) => file))
      const files = pieces.flatMap(({ title, file }, index) => {
        const name = placeOf(file, saveFolder).split(/[\\/]/).at(-1) ?? ''
        const bytes = sizes[index]
        return bytes && isSafeName(name) ? [{ title, name, bytes, file }] : []
      })
      if (files.length === 0) continue
      const { videoId, title, quality, durationSeconds } = video
      const picture = await this.pictureOf(videoId, room, pictures)
      room -= picture?.length ?? 0
      const description = this.descriptionOf(videoId)
      this.items.push({
        offered: {
          ...{ videoId, title, quality, durationSeconds },
          files: files.map(({ title, name, bytes }) => ({ title, name, bytes })),
          picture,
          ...(description && { description }),
        },
        files: files.map(({ file }) => file),
      })
    }
    if (ids.length === 0 || this.items.length > 0) return null
    return wanted.some(({ isCopied }) => isCopied) ? NOT_FROM_HERE : FILE_GONE
  }

  private descriptionOf(videoId: string): string | undefined {
    try {
      return this.options.texts.description(videoId)
    } catch {
      return undefined
    }
  }

  private async pictureOf(videoId: string, room: number, pictures: SendOptions['pictures']) {
    const bytes = await pictures.get(videoId)
    const text = bytes && toBase64(bytes)
    return text && text.length <= Math.min(room, MOST_PICTURE) ? text : null
  }

  file(item: number, file: number): { file: string; bytes: number; title: string } | undefined {
    const going = this.items[item]
    const path = going?.files[file]
    const about = going?.offered.files[file]
    if (!going || !path || !about) return undefined
    return { file: path, bytes: about.bytes, title: shownTitle(going.offered) }
  }
}
