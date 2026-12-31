/**
 * How the picture is converted for an exact cut: what FFmpeg needs before the file, and how it writes
 * the new picture. The size of the picture decides how many bits it gets, see cut-part.ts.
 */
export declare function exactPicture(codec: string | undefined): {
  decode: string[]
  encode: string[]
}

/** How a few pictures are made again in the format of the video itself, or nothing where that is not possible. */
export declare function sameKindOfPicture(codec?: string, pixels?: string): string[] | undefined
