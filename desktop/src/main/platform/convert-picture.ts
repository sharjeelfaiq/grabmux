type Convert = (codec: string | undefined) => { decode: string[]; encode: string[] }

/** The FFmpeg of Grabmux has this encoder for H.264, which needs no graphics chip. */
export const exactPicture: Convert = () => ({
  decode: [],
  encode: ['-c:v', 'libopenh264', '-pix_fmt', 'yuv420p'],
})

const ENCODERS: Record<string, string[]> = {
  h264: ['-c:v', 'libopenh264', '-bf', '0'],
  vp9: ['-c:v', 'libvpx-vp9', '-deadline', 'good', '-cpu-used', '4', '-row-mt', '1'],
  av1: ['-c:v', 'libsvtav1', '-preset', '8'],
}

/** How a few pictures are made in the format of a video, so that they can stand before the others in it. */
export function sameKindOfPicture(codec = '', pixels = ''): string[] | undefined {
  // The encoder for H.264 knows only the first of the two.
  const isUsual = pixels === 'yuv420p' || (pixels === 'yuv420p10le' && codec !== 'h264')
  return isUsual ? ENCODERS[codec] : undefined
}
