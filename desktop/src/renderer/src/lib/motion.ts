/** False when Windows shall not show animations. */
export const hasMotion = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches

/** A time and a curve of motion.css, for what CSS alone cannot move. */
export function timing(time: 'fade' | 'short' | 'long', curve?: 'comes' | 'moves') {
  const styles = getComputedStyle(document.documentElement)
  const [duration, easing] = [`--motion-${time}`, `--ease-${curve}`].map((name) =>
    styles.getPropertyValue(name).trim(),
  ) as [string, string]
  // CSS may write 0.25s for 250ms.
  const factor = duration.endsWith('ms') ? 1 : 1000
  return { duration: parseFloat(duration) * factor, easing: easing || 'linear' }
}
