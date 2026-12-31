import engine from '../../modules/grabmux-engine'

// Shared code asks which of the two it is, so the other one stays possible here.
export const SYSTEM: 'Windows' | 'Android' = 'Android'
/** What downloads wait for when they must not cost data. */
export const CONNECTION = 'Wi-Fi'
export const JS_RUNTIME = 'quickjs'
/** An alarm wakes Grabmux for the rest. Android limits work in the background to some hours a day. */
export const AWAKE_BEFORE_MS = 5 * 60 * 1000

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

export const sha256 = (text: string): Promise<string> => engine.sha256OfText(text)

/** The app's folders on Android say nothing about the user. */
export const hideHome = (line: string): string => line
