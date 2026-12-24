import { hideHome } from '@platform/system'

/**
 * Logs may be shared with others. YouTube's stream addresses contain the user's
 * IP address, and the folder of a Windows user contains their name.
 */
export const hidePrivateText = (line: string): string =>
  hideHome(
    line
      .replace(/(https?:\/\/[\w.-]+\.googlevideo\.com)\/[^\s"'<>]*/gi, '$1/...')
      // yt-dlp repeats a damaged line of a cookie file in its warning.
      .replace(/(skipping cookie file entry).*/i, '$1'),
  )
