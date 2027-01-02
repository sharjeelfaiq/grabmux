import { stat } from 'node:fs/promises'
import { readBytes } from '@platform/files'
import { checkFile } from '@shared/backend/engines/check-file'

const VIDEO = /\.(mp4|mkv|webm|mov|3gp)$/i
const SOUND = /\.(mp3|m4a|opus|ogg|flac|wav|aac|aiff|mka)$/i
const PICTURE = /\.(jpe?g|png|webp|gif|heic)$/i

/** Twice as much as the largest picture that Grabmux gets from a site. It is read as a whole, also on a phone. */
const MOST_PICTURE_BYTES = 32 * 1024 * 1024
/** What jpg, png, webp, gif and heic begin with. */
const STARTS = [
  /^\xff\xd8\xff/,
  /^\x89PNG/,
  /^RIFF[^]{4}WEBP/,
  /^GIF8[79]a/,
  /^[^]{4}ftyp(hei[cxms]|hev[cxms]|m[is]f1)/,
]

/**
 * Whether a file is what its name says. Anybody can make a backup, and a web page, a playlist or a program in it can
 * have the name of a video.
 */
export async function isMedia(
  ffprobe: string,
  path: string,
  name: string,
  signal?: AbortSignal,
): Promise<boolean> {
  if (PICTURE.test(name)) return isPicture(path).catch(() => false)
  const video = VIDEO.test(name)
  if (!video && !SOUND.test(name)) return false
  const expected = { video, audio: !video, durationSeconds: null }
  let stop = () => Promise.resolve()
  const onStop = () => void stop()
  signal?.addEventListener('abort', onStop)
  try {
    return (await checkFile(ffprobe, path, expected, undefined, (it) => (stop = it))) === undefined
  } finally {
    signal?.removeEventListener('abort', onStop)
  }
}

async function isPicture(path: string): Promise<boolean> {
  const { size } = await stat(path)
  if (size > MOST_PICTURE_BYTES) return false
  const start = String.fromCharCode(...(await readBytes(path)).subarray(0, 12))
  return STARTS.some((one) => one.test(start))
}
