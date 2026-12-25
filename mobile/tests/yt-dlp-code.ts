import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const assets = join(__dirname, '../engine/assets/common')
const file = existsSync(assets)
  ? readdirSync(assets).find((name) => name.startsWith('yt-dlp'))
  : undefined

/** Only where the programs of the app were fetched. */
export const hasYtDlp = file !== undefined

/** Runs Python with the real code of yt-dlp as its first argument. Answers with its last line. */
export function withYtDlp(script: string, ...args: string[]): unknown {
  const all = ['-c', script, join(assets, file!), ...args]
  const output = execFileSync('/usr/bin/python3', all, { encoding: 'utf8' })
  return JSON.parse(output.trim().split('\n').at(-1)!)
}
