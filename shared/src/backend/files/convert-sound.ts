import type { MadeFormat, MadeSound } from '@shared/facts/files/sound-format'
import { extname } from 'node:path'
import { argsForEnding } from '@shared/backend/downloads/ffmpeg-args'
import type { MergedVideo } from '@shared/backend/downloads/finish-video'
import { probe } from '@shared/backend/downloads/probe'
import { remakeFile } from '@shared/backend/downloads/remake-file'

interface Format {
  ending: string
  codec: RegExp
  encoder: (kbps: number, isLossless: boolean) => string[]
}
const FORMATS: Record<MadeFormat, Format> = {
  mp3: {
    ...{ ending: '.mp3', codec: /^mp3$/ },
    encoder: (kbps) => ['libmp3lame', '-b:a', `${kbps}k`],
  },
  opus: {
    ...{ ending: '.opus', codec: /^opus$/ },
    encoder: (kbps) => ['libopus', '-b:a', `${kbps}k`],
  },
  aac: { ending: '.m4a', codec: /^aac$/, encoder: (kbps) => ['aac', '-b:a', `${kbps}k`] },
  flac: {
    ...{ ending: '.flac', codec: /^flac$/ },
    // Without this, the sound of the site would be stretched to 24 bits, which only take up room.
    encoder: (_, isLossless) => ['flac', ...(isLossless ? [] : ['-sample_fmt', 's16'])],
  },
  wav: { ending: '.wav', codec: /^pcm_s16le$/, encoder: () => ['pcm_s16le'] },
}
/** The MP3 of the site may be a little larger than it says. */
const SPARE = 1.05

/**
 * Makes the finished sound into what the user asked for. If the site has sent that already, it is only
 * put into the right kind of file, without converting it. Answers with nothing if it cannot be made.
 */
export async function convertSound(
  video: MergedVideo,
  { format, kbps }: MadeSound,
): Promise<string | undefined> {
  const { onConverting } = video.request
  const { ending, codec, encoder } = FORMATS[format]
  onConverting?.(0)
  const found = await soundIn(video)
  const name = found?.codec_name ?? ''
  const bits = found?.bit_rate
  const isSmall = format !== 'mp3' || (bits !== undefined && bits <= kbps * 1000 * SPARE)
  const isReady = codec.test(name) && isSmall
  if (isReady && extname(video.merged) === ending) return video.merged
  return remakeFile(video, {
    name: `converted${ending}`,
    args: [
      ...['-map', '0:a:0', '-c:a'],
      ...(isReady ? ['copy'] : encoder(kbps, /^(flac|alac|pcm_)/.test(name))),
      ...argsForEnding(ending),
    ],
    onDone: onConverting,
  })
}

async function soundIn(video: MergedVideo) {
  const show = ['-select_streams', 'a:0', '-show_entries', 'stream=codec_name,bit_rate']
  const found = await probe(video, show).catch(() => undefined)
  return found?.streams[0]
}
