import type { Notice } from '@shared/backend/app/notices'
import { toBase64 } from '@shared/backend/common/base64'
import type { PictureStore } from '@shared/backend/database/pictures'
import type { BackendOptions } from '@shared/backend/options'
import { canTryAgain } from '@shared/facts/problems/failures'
import type { Sound } from '@shared/facts/app/sounds'
import { kindOf } from '@shared/facts/saved/kind'
import engine from '../../modules/grabmux-engine'
import type { NoticeVideo } from '../../modules/grabmux-engine/notices'
import { savedFile } from '../platform/saving'

/** As under the video on Downloading. Other files open only in other apps, and those are in Share. */
const WORDS: Partial<Record<ReturnType<typeof kindOf>, string>> = {
  video: 'Watch',
  sound: 'Play',
  photo: 'Open photo',
}

type Pictures = Pick<PictureStore, 'known'>
type Lists = Pick<BackendOptions, 'history' | 'failed'> & { pictures: Pictures }

/** The small picture as Android gets it, if Grabmux has one. The internet is not asked for it. */
export function pictureText(pictures: Pictures, videoId: string): string | null {
  const jpeg = pictures.known(videoId)
  return jpeg && toBase64(jpeg)
}

/** Android shows it while another app is in front, with what the user may want to do next. */
export function showEnd(lists: Lists, notice: Notice, sound: Sound | null): void {
  const { title, body, page, video } = notice
  const about = video && {
    ...{ id: video.id, picture: pictureText(lists.pictures, video.id) },
    ...{ press: null, word: '', address: null, type: '' },
    ...nextSteps(lists, video, notice.problem),
  }
  void engine.notify(title, body, page, sound, about ?? null).catch(() => undefined)
}

function nextSteps(
  { history, failed }: Lists,
  { id, file }: NonNullable<Notice['video']>,
  problem: Notice['problem'],
): Partial<NoticeVideo> {
  if (problem) {
    const item = failed.list().find(({ videoId }) => videoId === id)
    const isWorth = item && canTryAgain(problem)
    return isWorth ? { press: `again ${item.id}`, word: 'Try again' } : {}
  }
  const item = history.list().find((one) => one.file === file)
  if (!item) return {}
  const { address, type } = savedFile(item.file)
  const word = WORDS[kindOf(item)]
  return { address, type, ...(word && { press: `watch ${item.id}`, word }) }
}
