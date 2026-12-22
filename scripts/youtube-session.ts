import { readFile } from 'node:fs/promises'

/** Where the owner's test session goes. The .dev folder is never committed. */
export const SESSION_FILE = 'youtube-cookies.txt'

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

/** yt-dlp options for the owner's test session, or none if there is no file. */
export async function sessionArgs(file: string): Promise<string[]> {
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  }
  const problem = sessionProblem(text)
  if (problem) throw new Error(`Cannot use ${file}: ${problem}.`)
  return ['--cookies', file]
}
