/** Chinese, Japanese and Thai have no spaces between words. */
const NO_SPACES = '\\u0e00-\\u0e7f\\u3000-\\u30ff\\u3400-\\u9fff\\uff00-\\uffef'
const BOTH_WITHOUT = new RegExp(`(?<=[${NO_SPACES}]) (?=[${NO_SPACES}])`, 'g')
const ENDS_WITHOUT = new RegExp(`[${NO_SPACES}]$`)
const BEGINS_WITHOUT = new RegExp(`^[${NO_SPACES}]`)

/** Several lines of a subtitle in one. */
export const oneLine = (text: string): string => text.replace(/\s+/g, ' ').replace(BOTH_WITHOUT, '')

/** One after the other, with a space if the language has one. */
export const joined = (text: string, next: string): string =>
  `${text}${ENDS_WITHOUT.test(text) && BEGINS_WITHOUT.test(next) ? '' : ' '}${next}`
