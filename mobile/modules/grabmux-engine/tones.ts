/**
 * Android's names of its colours. The first kind is the colour of the wallpaper itself, and the others are greys with a
 * little of it. The number says how dark one is: 0 is white and 1000 is black, whatever the wallpaper is.
 */
export const TONES = [
  ...(['accent1_100', 'accent1_200', 'accent1_700', 'accent1_900'] as const),
  ...(['neutral1_10', 'neutral1_50', 'neutral1_100'] as const),
  ...(['neutral1_700', 'neutral1_800', 'neutral1_900'] as const),
  ...(['neutral2_100', 'neutral2_200', 'neutral2_400'] as const),
  ...(['neutral2_500', 'neutral2_600', 'neutral2_700'] as const),
]
/** Each one as "#rrggbb". */
export type Tones = Record<(typeof TONES)[number], string>
