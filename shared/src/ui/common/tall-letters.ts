/** Hebrew and Arabic with Urdu, the writings from Hindi to Burmese, and the letters of Vietnamese with two signs. */
const TALL = [
  [0x590, 0x10ff],
  [0x1ea0, 0x1ef9],
  [0xfb1d, 0xfeff],
] as const

/**
 * Whether words need higher lines than English. Their letters go higher and deeper, or have signs above and below, which
 * the usual lines would cut. One such word is enough.
 */
export const hasTallLetters = (words: string): boolean =>
  [...words].some((letter) => {
    const code = letter.codePointAt(0)!
    return TALL.some(([first, last]) => code >= first && code <= last)
  })
