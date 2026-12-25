import { extname, join } from 'node:path'
import { writeBytes } from '@platform/files'
import { moveWithoutOverwriting } from '@platform/saving'
import { EXTRA_NAMES, type Extra } from '@shared/extras'
import { errorText } from '../error-text'
import { toJpeg } from './cover'
import type { MergedVideo } from './finish-video'
import type { SavedPiece } from './split-video'

/** A file that is still in the job's folder. */
export interface MadeExtra {
  extra: Extra
  file: string
}

const MAKERS: Record<Extra, (video: MergedVideo) => Promise<string | undefined>> = {
  picture: makePicture,
}

/** Makes what the user wants beside the video. What fails is left out, and never costs the video. */
export async function makeExtras(
  video: MergedVideo,
  onProblem?: (output: string) => void,
): Promise<MadeExtra[]> {
  const made: MadeExtra[] = []
  for (const extra of video.request.extras?.kinds ?? []) {
    if (video.isStopped()) break
    try {
      const file = await MAKERS[extra](video)
      if (file) made.push({ extra, file })
    } catch (error) {
      const output = errorText(error)
      video.request.log?.write(`${extra}: ${output}`)
      onProblem?.(output)
    }
  }
  return made
}

/** Moves them to this place, beside the video with the same name. */
export async function moveExtras(
  { request, extras = [] }: Pick<MergedVideo, 'request' | 'extras'>,
  { folder, name }: { folder: string; name: string },
): Promise<SavedPiece[]> {
  const saved: SavedPiece[] = []
  for (const { extra, file } of extras) {
    try {
      const moved = await moveWithoutOverwriting(file, folder, name, extname(file))
      saved.push({ title: EXTRA_NAMES[extra], file: moved })
    } catch (error) {
      request.log?.write(`${extra}: ${errorText(error)}`)
    }
  }
  return saved
}

/** A JPG and a PNG stay as they are. Not every program can open WebP, which many sites send. */
async function makePicture(video: MergedVideo): Promise<string | undefined> {
  const { request, workFolder, isStopped, onStart } = video
  // Nobody who cancels has to wait for the site.
  const stopped = new Promise<null>((done) => onStart(() => Promise.resolve(done(null))))
  const picture = await Promise.race([request.extras!.getPicture(), stopped])
  if (!picture || isStopped()) return undefined
  if (picture.type === 'webp') return toJpeg(video, picture, 'preview.jpg')
  const file = join(workFolder, `preview.${picture.type === 'png' ? 'png' : 'jpg'}`)
  await writeBytes(file, picture.bytes)
  return file
}
