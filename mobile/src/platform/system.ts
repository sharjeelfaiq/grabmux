export const SYSTEM = 'Android'
export const JS_RUNTIME = 'quickjs'

/** Android counts bytes, and adds some to the name while the file is being written. */
export const nameRoom = (_folder: string): number => 220

export function nameLength(text: string): number {
  let bytes = 0
  for (const character of text) {
    const code = character.codePointAt(0)!
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4
  }
  return bytes
}

/** The app's folders on Android say nothing about the user. */
export const hideHome = (line: string): string => line
