import { plain } from '../outside/plain'

const LONGEST_TITLE = 200

/**
 * Characters that nobody sees, but an AI app reads. The two that Persian, Hindi and emojis need to join
 * letters stay.
 */
const UNSEEN = /[\u00ad\u180e\u200b\u2060-\u2064\ufeff\u{e0000}-\u{e0fff}]/gu
export const seen = (text: string): string => plain(text.replace(UNSEEN, ''))

/** Text that strangers wrote. It may try to give orders to the AI app. */
export const strange = (text: string): string => seen(text).slice(0, LONGEST_TITLE)
