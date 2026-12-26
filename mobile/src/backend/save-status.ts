import { fromBase64 } from '@shared/backend/base64'
import type { HistoryStore } from '@shared/backend/database/history'
import type { PictureStore } from '@shared/backend/database/pictures'
import { errorText } from '@shared/backend/error-text'
import { STATUS_NAME, statusId } from '@shared/status'
import engine, { type StatusFile } from '../../modules/grabmux-engine'
import { copyToFolder } from '../platform/saving'

/** The small picture for the history, which Android makes. */
export async function statusPicture(uri: string | undefined): Promise<Uint8Array | null> {
  const jpeg = uri ? await engine.statusPicture(uri) : null
  return jpeg ? fromBase64(jpeg) : null
}

const twoDigits = (number: number) => `${number}`.padStart(2, '0')

/** Such as "WhatsApp Status 2026-12-25 18.04". Android adds a number if there is such a file. */
function titleOf(changedAt: number): string {
  const time = new Date(changedAt)
  const day = [time.getFullYear(), time.getMonth() + 1, time.getDate()].map(twoDigits).join('-')
  return `${STATUS_NAME} ${day} ${twoDigits(time.getHours())}.${twoDigits(time.getMinutes())}`
}

interface Kept {
  history: HistoryStore
  pictures: PictureStore
  saveFolder: () => string
}

/** Copies one status out of WhatsApp's folder, and answers with what went wrong. */
export const createSaveStatus =
  ({ history, pictures, saveFolder }: Kept) =>
  async (status: StatusFile): Promise<string | null> => {
    const title = titleOf(status.changedAt)
    const id = statusId(status.name)
    try {
      const file = await copyToFolder(status, saveFolder(), title)
      history.add({ id, title, durationSeconds: null }, { kind: 'best' }, file)
    } catch (error) {
      return explain(errorText(error))
    }
    pictures.know({ id, thumbnailUrl: status.uri })
    await pictures.save(id)
    return null
  }

function explain(reason: string): string {
  if (reason.includes('ENOENT')) {
    return 'This status is not there any more. WhatsApp removes each one after about 24 hours.'
  }
  if (reason.includes('ENOSPC')) return 'The phone is full. Free some space, then save again.'
  if (reason.includes('EACCES')) {
    return 'The save folder was not found, or Grabmux may not use it any more. Choose another one in Settings.'
  }
  return 'This status could not be copied. Try again.'
}
