/** So often the screen hears how far a download is. */
export const REPORT_EVERY_MS = 500

/**
 * A smaller step than this, in percent, is hardly seen, so it is not worth a motion. A download of
 * more than about two minutes then costs nothing extra.
 */
const VISIBLE = 0.4

/**
 * How long the line takes from one report to the next, so that it never stands still between them and
 * is never ahead of the download. A download that starts again puts it back at once.
 */
export const glideMs = (before: number, now: number): number =>
  now - before >= VISIBLE ? REPORT_EVERY_MS : 0
