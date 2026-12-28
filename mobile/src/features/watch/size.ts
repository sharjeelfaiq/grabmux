export interface Size {
  width: number
  height: number
}
/**
 * An upright video fills an upright screen when at most a quarter of its picture is lost. Any other is
 * shown whole.
 */
export function fillsScreen(video: Size, screen: Size): boolean {
  if (video.height <= video.width || screen.height <= screen.width) return false
  const [one, other] = [video.width / video.height, screen.width / screen.height]
  return Math.min(one, other) / Math.max(one, other) >= 0.75
}
