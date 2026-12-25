type Convert = (codec: string | undefined) => { decode: string[]; encode: string[] }

/** The FFmpeg of Grabmux has this encoder for H.264, which needs no graphics chip. */
export const exactPicture: Convert = () => ({
  decode: [],
  encode: ['-c:v', 'libopenh264', '-pix_fmt', 'yuv420p'],
})
