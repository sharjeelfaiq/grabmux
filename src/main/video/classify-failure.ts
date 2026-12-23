import type { FailureKind } from '@shared/failures'

/**
 * Checked from top to bottom. The order matters: yt-dlp adds "please report this
 * issue" to many errors, and "not available" is part of more precise messages.
 */
const PATTERNS: [FailureKind, RegExp][] = [
  ['engine', /Reinstall Grabmux|^(Error: )?spawn .+ E[A-Z]+/m],
  ['bot-check', /not a bot|captcha challenge/i],
  ['rate-limit', /rate-limited by YouTube|HTTP Error 429/i],
  ['age-check', /confirm your age|inappropriate for some users/i],
  ['private', /private video|video is private/i],
  ['members-only', /members-only|this channel's members/i],
  ['purchase', /requires payment|Premium members/i],
  ['region', /in your country|geo.?restriction/i],
  ['drm', /DRM protected/i],
  ['upcoming', /live event will begin|Premieres in|Premiere will begin/i],
  ['live', /live event has ended|live stream recording is not available/i],
  ['removed', /has been removed|has been terminated|no longer available/i],
  ['disk-full', /No space left on device|WinError 112\b|ENOSPC/],
  [
    'folder',
    /unable to (write data|open for writing|rename file|create directory)|Permission denied|No such file or directory|\[WinError (3|5|21|32|1167)\]|\b(EACCES|EPERM|ENOENT|ENOTDIR|EROFS|EBUSY|EIO|UNKNOWN)\b/,
  ],
  ['merge', /Postprocessing:/],
  [
    'network',
    /getaddrinfo|Failed to (resolve|establish)|Unable to connect|Connection (aborted|reset|refused)|timed out|took too long|more expected|bytes missing|not get any data|EOF occurred|HTTP Error 5\d\d/i,
  ],
  ['refused', /HTTP Error 403/],
  [
    'extraction',
    /Requested format is not available|Unable to extract|Failed to extract|No video formats found|please report this issue|(unexpected|readable) video details/i,
  ],
  ['unavailable', /video (is )?(unavailable|not available)/i],
]

/** Finds out what went wrong from what yt-dlp, FFmpeg or Windows said. */
export function classifyFailure(output: string): FailureKind {
  // Warnings often mention problems that yt-dlp then worked around. Only a warning tells
  // that every stream is protected, because the error after it names no reason.
  const text = output.replace(/^WARNING: (?!.*This video is DRM protected).*$/gim, '')
  return PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'unknown'
}
