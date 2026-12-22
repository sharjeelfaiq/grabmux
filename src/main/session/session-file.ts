const HEADER = /^# (Netscape )?HTTP Cookie File/

/** Explains why a cookie file cannot be used. Never includes cookie values. */
export function sessionProblem(text: string): string | undefined {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  if (!HEADER.test(lines[0] ?? '')) return 'it is not in the Netscape cookie file format'

  const cookies = lines
    .map((line) => line.replace(/^#HttpOnly_/, ''))
    .filter((line) => line.trim() && !line.startsWith('#'))
    .map((line) => line.split('\t'))
  if (cookies.length === 0 || cookies.some((fields) => fields.length !== 7)) {
    return 'it contains no readable cookies'
  }
  if (cookies.some(([domain = '']) => !/^\.?([a-z0-9-]+\.)*youtube\.com$/i.test(domain))) {
    return 'it also contains cookies for other sites. Export youtube.com only'
  }
  if (!cookies.some((fields) => fields[5] === 'LOGIN_INFO')) {
    return 'you were not signed in to YouTube when you exported it'
  }
  return undefined
}
