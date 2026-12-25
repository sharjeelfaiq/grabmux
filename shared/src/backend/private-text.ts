import { hideHome } from '@platform/system'

/**
 * Logs may be shared with others. The stream addresses of the sites can contain the user's
 * IP address, and the folder of a Windows user contains their name.
 */
const STREAMS =
  /(https?:\/\/[\w.-]*(?:googlevideo\.com|tiktokcdn[\w-]*\.com|tiktokv\.\w+|webapp-prime[\w.-]*|fbcdn\.net|cdninstagram\.com|akamaized\.net))\/[^\s"'<>]*/gi

export const hidePrivateText = (line: string): string =>
  hideHome(
    line
      .replace(STREAMS, '$1/...')
      // yt-dlp repeats a damaged line of a cookie file in its warning.
      .replace(/(skipping cookie file entry).*/i, '$1'),
  )
