import type { FailureKind } from '@shared/facts/problems/failures'

/**
 * Checked from top to bottom. The order matters: yt-dlp adds "please report this
 * issue" to many errors, and "not available" is part of more precise messages.
 */
const PATTERNS: [FailureKind, RegExp][] = [
  // From additions/only-public.ts, which stops the connection.
  ['home-address', /Grabmux opens only public addresses/],
  // First, because earlier lines may tell of other problems that were over.
  ['stuck', /^ERROR: This program stopped working twice/m],
  // Before the network, because yt-dlp says of a proxy too that it could not connect.
  ['proxy-kind', /FFmpeg cannot use this kind of proxy/],
  [
    'proxy',
    /(connect|connection) to proxy|Could not resolve proxy|Tunnel connection failed|Proxy Authentication Required|HTTP Error 407|SOCKS[45]?(Auth)?Error|SocksHTTPS?Connection\(.*Failed to establish|authentication methods? (were|was) rejected|invalid username or password/i,
  ],
  ['wrong-password', /wrong (video )?password|incorrect password/i],
  // Bandcamp plays such a track only to those who bought it, and Mixcloud to subscribers of a person.
  ['purchase', /\[Bandcamp\] .*No video formats found|\[mixcloud\] .*registered users/i],
  ['password', /(protected (by|with) a|requires? a|needs a) password|--video-password/i],
  ['members-only', /members-only|this channel's members|subscriber-only|channel subscription/i],
  ['engine', /Reinstall Grabmux|GrabmuxOnlyPublic|^(Error: )?spawn .+ E[A-Z]+/m],
  ['bot-check', /not a bot|captcha challenge/i],
  ['rate-limit', /rate-limited by YouTube|HTTP Error 429/i],
  [
    'age-check',
    /confirm your age|inappropriate for some users|age-restricted and requires|Age-restricted adult content|NSFW tweet requires|Restricted Video|not be comfortable for some audiences/i,
  ],
  [
    'private',
    /private video|(video|account) is private|permission to view this post|registered users who follow this account|protected tweet|limits who can view|Private subreddit/i,
  ],
  [
    'no-video',
    /There is no video in this post|This file has no format of a video|No video could be found in this post|Unsupported URL: https?:\/\/\S*instagram\.com\/p\//i,
  ],
  // From additions/read-stories.ts.
  ['account-check', /wants a check of this account/],
  ['story-ended', /This story has ended/],
  // Facebook and Instagram often do not say whether a video is gone or only for people signed in.
  [
    'sign-in',
    /login page|log in to (continue|access)|content is unreachable|Log ?in for access|logged.in|login required|registered users|empty media response|requiring login|requires authentication|authentication is required|need to log in|opted in is required|HTTP Error 403: Blocked/i,
  ],
  ['purchase', /requires payment|Premium members/i],
  ['region', /in your country|geo.?restrict|withheld in/i],
  ['drm', /DRM protected|use DRM protection/i],
  ['refused-site', /primarily used for piracy|will not be supported/i],
  ['not-live', /not currently live|This livestream has ended/i],
  ['upcoming', /live event will begin|Premieres in|Premiere will begin/i],
  [
    'live',
    /live event has ended|live stream recording is not available|extractor \(Twitter(Broadcast|Spaces)\)/i,
  ],
  ['elsewhere', /No suitable extractor|This short link leads to no video/i],
  [
    'removed',
    /has been removed|has been terminated|no longer available|deleted by the|suspended account|\[twitter\] \d+: Suspended|no longer exists|violated the/i,
  ],
  // TikTok names only a number, such as 203009 for a short drama, and yt-dlp asks to report each.
  ['withheld', /not available, status code \d+/i],
  ['file-too-large', /File too large|WinError 223\b|EFBIG/],
  // The last two are about the history.
  [
    'disk-full',
    /No space left on device|WinError 112\b|ENOSPC|database or disk is full|SQLITE_FULL/,
  ],
  [
    'folder',
    /unable to (write data|open for writing|rename file|create directory)|Permission denied|No such file or directory|\[WinError (3|5|21|32|1167)\]|\b(EACCES|EPERM|ENOENT|ENOTDIR|EROFS|EBUSY|EIO|UNKNOWN)\b/,
  ],
  ['merge', /Postprocessing:/],
  // Windows, Android, Python and curl each have words of their own for it.
  [
    'network',
    /getaddrinfo|(Failed to|Could not) (resolve|establish|connect)|Unable to connect|Connection (abort|aborted|reset|refused)\b|timed out|took too long|bytes missing|not get any data|EOF occurred/i,
  ],
  [
    'network',
    /No address associated|name resolution|Name or service not known|servname provided|Network is unreachable|No route to host/i,
  ],
  [
    'network',
    /more expected|bytes, expected \d+ bytes|transfer closed|closed connection without|Empty reply/i,
  ],
  ['server', /HTTP Error 5\d\d|The site changed this file/i],
  // Vimeo says no more about a video that may be shown only on some pages, or that is not there.
  ['unavailable', /\[vimeo\S*\] .*(HTTP Error 40[34]|embed-only)/i],
  [
    'unavailable',
    /\[(generic|pinterest|snapchat|linkedin|threads|bluesky|soundcloud|bandcamp)\S*\] .*HTTP Error 40[04]/i,
  ],
  // A clip that was deleted. YouTube then answers with a page about nothing.
  ['unavailable', /\[youtube:clip\] .*(Unable to find video ID|NoneType)/],
  ['unavailable', /\[mixcloud\] .*(Track not found|is restricted|play limit)/i],
  ['unavailable', /\[(twitch|kick)\S*\] .*(does not exist|not.found)/i],
  // An address of a file works for some hours, and then some sites say that there is nothing. The last one is
  // from save-files.ts.
  [
    'refused',
    /HTTP Error 403|download video data: HTTP Error 4(04|10)|fragment \d+ not found|did not send the photo/,
  ],
  [
    'extraction',
    /Requested format is not available|Unable to extract|Failed to extract|No video formats found|please report this issue|(unexpected|readable) video details/i,
  ],
  [
    'unavailable',
    /(video|tweet) (is )?(unavailable|not available)|\[dailymotion\] \w+: Not found|Unsupported URL|blocked from accessing this post/i,
  ],
]

/** Finds out what went wrong from what yt-dlp, FFmpeg or Windows said. */
export function classifyFailure(output: string): FailureKind {
  // Warnings often mention problems that yt-dlp then worked around. Only a warning tells
  // that every stream is protected, because the error after it names no reason.
  const text = output.replace(/^WARNING: (?!.*This video is DRM protected).*$/gim, '')
  return PATTERNS.find(([, pattern]) => pattern.test(text))?.[0] ?? 'unknown'
}
