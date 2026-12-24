import { homedir } from 'node:os'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const home = homedir()
// The folder also appears with doubled backslashes, inside JSON.
const HOME = new RegExp([home.replaceAll('\\', '\\\\'), home].map(escape).join('|'), 'gi')

/**
 * Logs may be shared with others. YouTube's stream addresses contain the user's
 * IP address, and the home folder usually contains their name.
 */
export const hidePrivateText = (line: string): string =>
  line
    .replace(/(https?:\/\/[\w.-]+\.googlevideo\.com)\/[^\s"'<>]*/gi, '$1/...')
    // yt-dlp repeats a damaged line of a cookie file in its warning.
    .replace(/(skipping cookie file entry).*/i, '$1')
    .replace(HOME, '%USERPROFILE%')
