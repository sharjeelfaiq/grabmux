export interface Scene {
  /** Draws one moment. */
  draw(moment: {
    width: number
    height: number
    /** 0 the first screen, 1 the link, 2 both lines, 3 the joint, 4 the apps, up to 5 while the file is saved. */
    place: number
    /** How far the pictures and the sound have moved on their lines. */
    flow: number
    /** Where the mouse is, from -1 to 1. */
    look: { x: number; y: number }
    isNight: boolean
    /** For an upright screen, where the words stand below the scene. */
    isTall: boolean
    /** Where the link stands on an upright first screen, or null for its usual place. */
    low: number | null
    /** From 0 to 1 while the scene wakes up. Both ends show the same view. */
    intro: number
  }): void
  /** Changes a picture. For the number, `part` says how much of it is used. */
  put(name: 'pc' | 'phone' | 'number', picture: TexImageSource, part?: number): void
}

interface Pictures {
  film: TexImageSource
  link: TexImageSource
  pc: TexImageSource
  phone: TexImageSource
  /** For a small or slow device: shadows with fewer points. */
  isSmall: boolean
}

export type MakeScene = (gl: WebGLRenderingContext, pictures: Pictures) => Scene | null
export const makeScene: MakeScene
