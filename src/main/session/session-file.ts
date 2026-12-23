const HEADER = /^# (Netscape )?HTTP Cookie File/
const YOUTUBE = /^\.?([a-z0-9-]+\.)*youtube\.com$/i
const HTTP_ONLY = /^#HttpOnly_/

/** Leaves out the cookies of every other site, so they are never saved or sent. */
export function onlyYouTube(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((line) => {
      const isNote = line.startsWith('#') && !HTTP_ONLY.test(line)
      return isNote || !line.trim() || YOUTUBE.test(line.replace(HTTP_ONLY, '').split('\t')[0]!)
    })
    .join('\n')
}

/** Explains why a cookie file cannot be used. Never includes cookie values. */
export function sessionProblem(text: string): string | undefined {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (!HEADER.test(lines[0] ?? '')) return 'it is not a cookies.txt file in the Netscape format'

  const cookies = lines
    .map((line) => line.replace(HTTP_ONLY, ''))
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.split('\t'))
  if (cookies.length === 0 || cookies.some((fields) => fields.length !== 7)) {
    return 'it contains no readable cookies of youtube.com'
  }
  if (cookies.some(([domain = '']) => !YOUTUBE.test(domain))) {
    return 'it also contains cookies for other sites. Export youtube.com only'
  }
  if (!cookies.some((fields) => fields[5] === 'LOGIN_INFO')) {
    return 'you were not signed in to YouTube when you exported it'
  }
  return undefined
}
