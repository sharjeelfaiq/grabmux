// For names that come from another device, or from a file that anybody can have made.

const ENDINGS =
  /\.(mp4|mkv|webm|mov|3gp|mp3|m4a|opus|ogg|flac|wav|aac|aiff|mka|jpe?g|png|webp|gif|heic)$/i
const PART = /^(?!\.{1,2}$)[^<>:"|?*\\/\p{Cc}]{1,255}$/u

/** The name of a folder or a file, and never a way to another folder. */
export const isSafePart = (part: string): boolean => PART.test(part)
/** The name of a video, a sound or a picture. */
export const isSafeName = (name: string): boolean => isSafePart(name) && ENDINGS.test(name)
