/**
 * How the picture is converted for an exact cut: what FFmpeg needs before the file, and how it writes
 * the new picture. The size of the picture decides how many bits it gets, see cut-part.ts.
 */
export declare function exactPicture(codec: string | undefined): {
  decode: string[]
  encode: string[]
}
