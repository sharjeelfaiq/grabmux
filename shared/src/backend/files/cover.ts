import { rename, writeFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { readBytes, writeBytes } from '@platform/files'
import { runWatched } from '@shared/backend/common/run-watched'
import { toBase64 } from '@shared/backend/common/base64'
import { openFile } from '@shared/backend/engines/file-formats'
import { errorText } from '@shared/backend/common/error-text'
import type { Picture } from './fetch-picture'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { COPY_ALL, argsForEnding } from '@shared/backend/downloads/ffmpeg-args'
import { remakeFile } from '@shared/backend/downloads/remake-file'

export interface Cover {
  isSquare: boolean
  get: () => Promise<Picture | null>
}

/** These have no place for a picture. */
export const canHaveCover = (file: string): boolean =>
  !/^\.(webm|mov|wav|aiff)$/.test(extname(file))

/** Old players do not show larger ones. */
const MAX_WIDTH = 1280

/**
 * Puts the picture of the video into the finished file, which keeps its name. Answers with false if
 * the file had to stay as it was.
 */
export async function addCover(
  video: MergedVideo,
  { isSquare, get }: Cover,
  stopping: AbortSignal,
): Promise<boolean> {
  const stopped = new Promise<null>((done) => {
    stopping.addEventListener('abort', () => done(null))
  })
  try {
    // Nobody who cancels has to wait for the site.
    const picture = await Promise.race([get(), stopped])
    const jpeg = picture && (await toJpeg(video, picture, 'cover.jpg', filterFor(isSquare)))
    if (!jpeg || video.isStopped()) return false
    const ending = extname(video.merged)
    const file = await remakeFile(video, {
      name: `with-cover${ending}`,
      args: await argsFor(ending, jpeg, video),
    })
    if (file) await rename(file, video.merged)
    return file !== undefined
  } catch (error) {
    video.request.log?.write(`Cover: ${errorText(error)}`)
    return false
  }
}

const filterFor = (isSquare: boolean) =>
  `${isSquare ? "crop='min(iw,ih)':'min(iw,ih)'," : ''}scale='min(${MAX_WIDTH},iw)':-2`

/** Players do not show WebP, which many sites send. */
export async function toJpeg(
  { request: { programs, log }, workFolder, onStart }: MergedVideo,
  { bytes, type }: Picture,
  name: string,
  /** Without one, the picture keeps its size. */
  filter?: string,
): Promise<string | undefined> {
  const original = join(workFolder, `picture.${type}`)
  const jpeg = join(workFolder, name)
  await writeBytes(original, bytes)
  const program = runWatched({
    folder: workFolder,
    file: programs.ffmpeg.path,
    args: [
      ...['-nostdin', '-hide_banner', '-v', 'warning', '-y'],
      // Named, so that FFmpeg never takes the file for a list of other addresses.
      ...['-f', `${type}_pipe`, ...openFile(original)],
      ...(filter ? ['-vf', filter] : []),
      ...['-frames:v', '1', '-pix_fmt', 'yuvj420p', '-q:v', filter ? '3' : '1', jpeg],
    ],
    log,
  })
  onStart(program.stop)
  return (await program.finished).code === 0 ? jpeg : undefined
}

async function argsFor(
  ending: string,
  jpeg: string,
  { request: { settings }, workFolder }: MergedVideo,
): Promise<string[]> {
  if (ending === '.mkv') {
    const about = ['-metadata:s:t', 'mimetype=image/jpeg', '-metadata:s:t', 'filename=cover.jpg']
    return [...COPY_ALL, '-attach', jpeg, ...about]
  }
  if (ending === '.opus' || ending === '.ogg') {
    const file = join(workFolder, 'cover.txt')
    await writeFile(file, `;FFMETADATA1\n[STREAM]\n${await asText(jpeg)}\n`)
    return [
      ...['-f', 'ffmetadata', ...openFile(file), ...COPY_ALL],
      // The title and the others first, then the picture beside them.
      ...['-map_metadata:s:a:0', '0:s:a:0', '-map_metadata:s:a:0', '1:s:0'],
    ]
  }
  const place = settings.expects.video ? 1 : 0
  return [
    ...[
      '-f',
      'jpeg_pipe',
      ...openFile(jpeg),
      ...COPY_ALL,
      '-map',
      '1',
      `-disposition:v:${place}`,
      'attached_pic',
    ],
    ...[`-metadata:s:v:${place}`, 'comment=Cover (front)'],
    ...argsForEnding(ending),
  ]
}

/** The way in which Opus files hold a picture: a block of FLAC, written as text. */
async function asText(jpeg: string): Promise<string> {
  const picture = await readBytes(jpeg)
  const mime = [...'image/jpeg'].map((letter) => letter.charCodeAt(0))
  const number = (value: number) => [24, 16, 8, 0].map((bits) => (value >>> bits) & 255)
  const FRONT_COVER = 3
  // Without a description, and players find the size themselves.
  const start = [FRONT_COVER, mime.length].flatMap(number)
  const middle = [0, 0, 0, 0, 0, picture.length].flatMap(number)
  const block = new Uint8Array(start.length + mime.length + middle.length + picture.length)
  block.set([...start, ...mime, ...middle])
  block.set(picture, block.length - picture.length)
  return `METADATA_BLOCK_PICTURE=${toBase64(block).replaceAll('=', '\\=')}`
}
