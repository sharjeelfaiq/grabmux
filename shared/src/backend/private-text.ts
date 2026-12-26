import { hideHome } from '@platform/system'

/**
 * Logs may be shared with others. The stream addresses of the sites can contain the user's
 * IP address, and the folder of a Windows user contains their name.
 */
const STREAMS =
  /(https?:\/\/[\w.-]*(?:googlevideo\.com|tiktokcdn[\w-]*\.com|tiktokv\.\w+|webapp-prime[\w.-]*|fbcdn\.net|cdninstagram\.com|twimg\.com|redd\.it|vimeocdn\.com|dmcdn\.net|cdndirector\.dailymotion\.com|pinimg\.com|sc-cdn\.net|licdn\.com|sndcdn\.com|soundcloud\.cloud|bcbits\.com|(?<=\.)mixcloud\.com(?<!www\.mixcloud\.com)|(?<=video\.)bsky\.app|bsky\.network|cloudfront\.net|ttvnw\.net|(?<=clips\.)kick\.com|akamaized\.net))\/[^\s"'<>]*/gi

/** The name and password of a proxy, which yt-dlp and FFmpeg write out with its address. */
const LOGIN = /\b([a-z][a-z\d+.-]*:\/\/)[^\s/@"'<>]+@/gi

/** An address, and wherever yt-dlp writes out what it looks for. */
const hideWords = (line: string, words: string | undefined): string => {
  const hidden = line.replace(/(search_query=)[^\s"'\]]+/gi, '$1...')
  return words ? hidden.replaceAll(words, '...') : hidden
}

export const hidePrivateText = (line: string, words?: string): string =>
  hideHome(
    hideWords(line, words)
      .replace(LOGIN, '$1...@')
      .replace(STREAMS, '$1/...')
      // yt-dlp repeats a damaged line of a cookie file in its warning.
      .replace(/(skipping cookie file entry).*/i, '$1'),
  )
