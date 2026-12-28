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
  return 1 / growth(video, screen) >= 0.75
}

/** So many times larger than whole a picture is when it fills the screen. */
export function growth(video: Size, screen: Size): number {
  const [across, up] = [screen.width / video.width, screen.height / video.height]
  return Math.max(across, up) / Math.min(across, up)
}
