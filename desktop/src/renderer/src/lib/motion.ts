/** False when Windows shall not show animations. */
export const hasMotion = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches
