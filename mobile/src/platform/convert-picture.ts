/**
 * Android does it with the chip of the phone. FFmpeg's own decoder for AV1 needs a graphics chip that
 * it can reach, so the one of Android is used. A phone without one keeps the normal cut.
 */
export const exactPicture = (codec: string | undefined) => ({
  decode: codec === 'av1' ? ['-c:v', 'av1_mediacodec'] : [],
  encode: ['-c:v', 'h264_mediacodec', '-ndk_async', '1', '-pix_fmt', 'nv12'],
})

/** A phone has an encoder only for H.264. A part of another video is made again as a whole. */
export const sameKindOfPicture = (codec?: string, pixels?: string) =>
  codec === 'h264' && pixels === 'yuv420p' ? [...exactPicture(codec).encode, '-bf', '0'] : undefined
