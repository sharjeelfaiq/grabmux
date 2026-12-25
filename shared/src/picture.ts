import { z } from 'zod'

/** How the picture is packed. Not every screen, TV or editing program can show each of them. */
const codec = z.enum(['h264', 'h265', 'vp9', 'av1'])
export type PictureCodec = z.infer<typeof codec>
export const CODEC_NAMES: Record<PictureCodec, string> = {
  ...{ h264: 'H.264', h265: 'H.265', vp9: 'VP9', av1: 'AV1' },
}

/** What a site calls it. */
const CODECS: [PictureCodec, RegExp][] = [
  ['h264', /^(avc|h264)/],
  ['h265', /^(hev|hvc|h265)/],
  ['vp9', /^vp0?9/],
  ['av1', /^av0?1/],
]
export const codecOf = (name: string | null | undefined): PictureCodec | null =>
  CODECS.find(([, pattern]) => pattern.test(name ?? ''))?.[0] ?? null

export const MAX_FPS = 30

/** The name goes to yt-dlp, where some other characters have a meaning. */
const versionId = z.string().regex(/^[\w.+-]{1,100}$/)

/** What the user wants of the picture beside its size. */
export const pictureWishSchema = z.object({
  codec: codec.optional(),
  noHdr: z.literal(true).optional(),
  /** At most 30 pictures a second. */
  isSlow: z.literal(true).optional(),
  /** Exactly this version of the video. */
  version: versionId.optional(),
})
export type PictureWish = z.infer<typeof pictureWishSchema>

/** One picture that a site offers for a video. */
export const versionSchema = z.object({
  id: versionId,
  resolution: z.number(),
  codec: codec.nullable(),
  fps: z.number().nullable(),
  isHdr: z.boolean(),
  /** With the usual sound. Null if the site does not say it. */
  estimatedBytes: z.number().nullable(),
  /** The same with the smallest sound. Missing if that is not known. */
  leastBytes: z.number().optional(),
  /** The same with AAC, which Plays anywhere has. */
  aacBytes: z.number().optional(),
  /** The file types beside MP4 and MKV that can hold it with a sound of the video. */
  fits: z.array(z.enum(['webm', 'mov'])),
})
export type Version = z.infer<typeof versionSchema>

const isFast = ({ fps }: Version) => (fps ?? 0) > MAX_FPS + 1

/** Those that meet the wishes. A wish that none can meet is left out and named. */
export function matching(versions: readonly Version[], wish: PictureWish) {
  let left = [...versions]
  const unmet: string[] = []
  const keep = (name: string, isFine: (version: Version) => boolean) => {
    const fine = left.filter(isFine)
    if (fine.length > 0) left = fine
    else unmet.push(name)
  }
  if (wish.codec) keep(CODEC_NAMES[wish.codec], (version) => version.codec === wish.codec)
  if (wish.noHdr) keep('a picture without HDR', ({ isHdr }) => !isHdr)
  if (wish.isSlow) keep(`${MAX_FPS} fps`, (version) => !isFast(version))
  return { left, unmet }
}

/** Which wishes make a difference for a video. */
export const differences = (versions: readonly Version[]) => ({
  codecs: codec.options.filter((one) => versions.some((version) => version.codec === one)),
  hdr: versions.some(({ isHdr }) => isHdr) && versions.some(({ isHdr }) => !isHdr),
  speed: versions.some(isFast) && !versions.every(isFast),
})

/** The same for people. */
export const versionName = ({ resolution, codec, fps, isHdr }: Version): string =>
  [`${resolution}p`, codec && CODEC_NAMES[codec], fps && `${Math.round(fps)} fps`, isHdr && 'HDR']
    .filter(Boolean)
    .join(', ')

/** The wishes in words. */
export const wishNames = ({ codec, noHdr, isSlow }: PictureWish): string[] =>
  [codec && CODEC_NAMES[codec], noHdr && 'no HDR', isSlow && `${MAX_FPS} fps`].filter(
    (name) => typeof name === 'string',
  )
