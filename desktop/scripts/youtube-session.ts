import { readFile } from 'node:fs/promises'
import { sessionProblem } from '@shared/backend/session/session-file'

/** Where the owner's test session goes. The .dev folder is never committed. */
export const SESSION_FILE = 'youtube-cookies.txt'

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
