import { rm } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { readBytes } from '@platform/files'
import { runProgram } from '@platform/run-program'
import { openSaved, savedBytes } from '@platform/saving'
import { placeInFile } from '@shared/facts/parts/place-in-file'
import { FILE_GONE } from '@shared/facts/problems/same-words'
import { timeOf } from '@shared/facts/text/video-text'
import { createTempFolder } from '@shared/backend/files/folders'
import type { BackendOptions } from '@shared/backend/options'

type Options = Pick<BackendOptions, 'programs' | 'settings' | 'history'>
type Item = ReturnType<Options['history']['list']>[number]

type PictureReply =
  | {
      ok: true
      title: string
      jpeg: Uint8Array
      /** False if only a part of the video was saved and nobody knows which one. */
      isExact: boolean
    }
  | { ok: false; message: string }

/** Neither side is longer. The other one keeps its proportion. */
const LONGEST_SIDE = 1280
const FIT = `scale=w='min(${LONGEST_SIDE},iw)':h='min(${LONGEST_SIDE},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`
/** A large file on a slow drive needs some seconds. */
const TIME_LIMIT_MS = 30_000
const PHOTO = /^\.(jpe?g|png|webp)$/i

const refuse = (message: string) => ({ ok: false as const, message })

/** One picture of a saved video, at this moment of the video on its site. It reads only the file. */
export async function pictureAt(
  options: Options,
  videoId: string,
  seconds: number,
): Promise<PictureReply> {
  const items = options.history.list().filter((item) => item.videoId === videoId)
  if (items.length === 0) return refuse('This video is not among the saved videos.')
  // The same video can be saved twice, once only as sound or in part.
  let why = ''
  for (const item of items) {
    const reply = await pictureOf(options, item, seconds)
    if (reply.ok) return reply
    why ||= reply.message
  }
  return refuse(why)
}

async function pictureOf(options: Options, item: Item, seconds: number): Promise<PictureReply> {
  if (item.quality.kind === 'audio') return refuse('Only the sound of this video was saved.')
  const at = placeInFile(item, seconds, options.settings.get().sponsorParts)
  if (at === 'missing') {
    return refuse(`The saved file does not have ${timeOf(seconds)}, because it was left out.`)
  }
  const isExact = at !== 'unknown'
  const place = isExact ? at : { index: 0, seconds }
  const file = item.files?.[place.index]?.file ?? item.file
  if ((await savedBytes(file)) === null) {
    return refuse(FILE_GONE)
  }
  const jpeg = await takePicture(options, file, place.seconds)
  if (jpeg) return { ok: true, title: item.title, jpeg, isExact }
  return refuse(
    `Grabmux found no picture at ${timeOf(seconds)} in this file. The video may be shorter.`,
  )
}

async function takePicture(
  options: Options,
  file: string,
  seconds: number,
): Promise<Uint8Array | undefined> {
  const { ffmpeg } = await options.programs()
  const folder = await createTempFolder()
  try {
    const picture = join(folder, 'picture.jpg')
    const { args, input } = openSaved(file)
    const { finished } = runProgram({
      file: ffmpeg.path,
      args: [
        ...['-nostdin', '-hide_banner', '-v', 'error'],
        ...(PHOTO.test(extname(file)) ? [] : ['-ss', seconds.toFixed(3)]),
        // The first picture that is not a cover.
        ...[...args, '-map', '0:V:0', '-frames:v', '1', '-vf', FIT],
        ...['-pix_fmt', 'yuvj420p', '-q:v', '4', picture],
      ],
      input,
      timeLimitMs: TIME_LIMIT_MS,
    })
    if ((await finished).code !== 0) return undefined
    return await readBytes(picture).catch(() => undefined)
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}
