/**
 * Everybody can write anything into the title of a video. Some characters are commands for a terminal,
 * and others turn the direction of the text, so that it seems to say something else.
 */
export const plain = (text: string): string =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, ' ')
    .replace(/ +/g, ' ')
    .trim()

/** Only characters that every program reads in the same way, whatever Windows uses for text. */
export const toJson = (value: unknown): string =>
  JSON.stringify(value).replace(
    /[\u007f-\uffff]/g,
    (one) => `\\u${one.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
