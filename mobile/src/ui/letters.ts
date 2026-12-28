import { Children, isValidElement, type ReactNode } from 'react'
import { useWindowDimensions } from 'react-native'

/** Words need so much room to be read well, for letters of the normal size. */
const LEAST = 95

/**
 * Whether the words of a line get too narrow, because the letters are large or the phone is small. Then they go
 * below what stands beside them. The rest of the line takes so much of the page.
 */
export function useIsTight(rest: number, least = LEAST): boolean {
  const { width, fontScale } = useWindowDimensions()
  return (width - rest) / fontScale < least
}

/** Whether so few lines are in view that nothing long may stay there while the rest scrolls. */
export function useIsShort(): boolean {
  const { height, fontScale } = useWindowDimensions()
  return height / fontScale < 420
}

/** A bold letter of Figtree is about so wide, compared with its size. */
const BOLD = 0.72

/**
 * How much larger a heading can get until its longest word needs more than the width of the page. A word is never
 * broken for that. So much of the page is taken by what stands beside it.
 */
export function useLargest(words: string, fontSize: number, beside: number): number {
  const { width } = useWindowDimensions()
  // Chinese and Japanese go on in the next line anywhere.
  const letters = Math.max(
    1,
    ...(words.match(/[a-z\u00c0-\u024f'-]+/gi) ?? []).map((one) => one.length),
  )
  return Math.max((width - beside) / (letters * BOLD * fontSize), 1)
}

export function wordsIn(children: ReactNode): string {
  return Children.toArray(children)
    .map((one) => {
      if (isValidElement<{ children?: ReactNode }>(one)) return wordsIn(one.props.children)
      return String(one)
    })
    .join('')
}

const isArabic = (code: number): boolean =>
  (code >= 0x590 && code <= 0x8ff) || (code >= 0xfb1d && code <= 0xfeff)
/** A letter of any other writing, from Hindi to Chinese. */
const isOther = (letter: string, code: number): boolean =>
  letter.toLowerCase() !== letter.toUpperCase() ||
  (code >= 0x900 && code < 0x2000) ||
  (code >= 0x3040 && code < 0xd800)

/**
 * Whether words are in Urdu or Arabic, which stand at the right. The first letter decides, whatever digits and signs
 * are before it. React Native puts them to the left in an app in English.
 */
export function isRightToLeft(words: string): boolean {
  for (const letter of words) {
    const code = letter.codePointAt(0)!
    if (isArabic(code)) return true
    if (isOther(letter, code)) return false
  }
  return false
}

/**
 * How much more room a line needs than one in English. Urdu has high and deep letters, and the writings of India and
 * Thailand have signs above and below. In the usual lines, both would be cut. One such word is enough.
 */
export function lineRoom(words: string): number {
  let room = 1
  for (const letter of words) {
    const code = letter.codePointAt(0)!
    if (isArabic(code)) return 1.6
    if (code >= 0x900 && code < 0x1100) room = 1.2
  }
  return room
}
