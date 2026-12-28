export const MIN_SIZE = { width: 640, height: 440 }
const PREFERRED = { width: 1180, height: 800 }

/** The starting size. It is smaller on small or strongly scaled screens. */
export function startSize(workArea: { width: number; height: number }) {
  const fit = (preferred: number, available: number, min: number) =>
    Math.max(min, Math.min(preferred, available))
  return {
    width: fit(PREFERRED.width, workArea.width, MIN_SIZE.width),
    height: fit(PREFERRED.height, workArea.height, MIN_SIZE.height),
  }
}
