/**
 * True for a version from yt-dlp's daily builds, which have the time as a fourth part, such as
 * 2026.12.22.232701. The kind in use is read from the version, so it is stored nowhere else.
 */
export const isPreview = (version: string): boolean => /^\d{4}\.\d{2}\.\d{2}\.\d{6}$/.test(version)

/** The line that starts every log. */
export const engineLine = (version: string): string =>
  `Download engine: yt-dlp ${version} (${isPreview(version) ? 'preview' : 'stable'})`

/** Compares dotted versions such as 2026.12.12 or 2.9.9 number by number. */
export function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number)
  const right = b.split('.').map(Number)
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}
