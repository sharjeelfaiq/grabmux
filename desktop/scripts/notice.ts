// Writes and removes the notice about a problem that everyone has. docs/maintenance.md explains it.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { FAILURES } from '@shared/facts/problems/failures'
import {
  MAX_NOTICE_DAYS,
  noticeFileSchema,
  outageText,
  outageTitle,
  type Outage,
} from '@shared/facts/problems/outage'

const USAGE = `Usage, in desktop/:
  npm run notice                                        shows the present notice
  npm run notice -- "Many videos cannot be read."       writes a new one
      --site YouTube --days 14 --failures extraction,refused   (these are the usual values)
  npm run notice -- --fixed engine=2026.12.30           says that a fix is out
      Use engine= for yt-dlp, or windows= and android= for a version of Grabmux
  npm run notice -- --end                               removes it
A sentence has at most 200 plain characters and no web address.`

const DAY_MS = 86_400_000
const dayOf = (date: Date) => date.toISOString().slice(0, 10)

/** Answers with the new notice, or null for none. Throws with a reason for the person who writes it. */
export function changeNotice(
  present: Outage | null,
  args: readonly string[],
  now: Date,
): Outage | null {
  const { values, positionals } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: {
      site: { type: 'string', default: 'YouTube' },
      days: { type: 'string', default: '14' },
      failures: { type: 'string', default: 'extraction,refused' },
      fixed: { type: 'string', multiple: true },
      end: { type: 'boolean' },
    },
  })
  const [fails] = positionals
  if (positionals.length > 1 || [fails, values.fixed, values.end].filter(Boolean).length !== 1) {
    throw new Error(USAGE)
  }
  if (values.end) return null
  if (values.fixed) {
    if (!present) throw new Error('There is no notice that could be fixed.')
    const fixedIn: Record<string, string | null> = { ...present.fixedIn }
    for (const fix of values.fixed) {
      const [place = '', version = ''] = fix.split('=')
      if (!(place in fixedIn)) throw new Error(USAGE)
      fixedIn[place] = version
    }
    return check({ ...present, fixedIn })
  }
  const { site } = values
  const failures = values.failures.split(',')
  const unknown = failures.find((kind) => !(kind in FAILURES))
  if (unknown !== undefined) {
    throw new Error(`Unknown failure "${unknown}". Use: ${Object.keys(FAILURES).join(', ')}`)
  }
  const days = Number(values.days)
  if (!(days >= 1 && days <= MAX_NOTICE_DAYS)) {
    throw new Error(`--days must be from 1 to ${MAX_NOTICE_DAYS}.`)
  }
  const time = now.toISOString().slice(11, 16).replace(':', '')
  return check({
    id: `${dayOf(now)}-${time}-${site.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 40),
    site,
    fails,
    since: dayOf(now),
    until: dayOf(new Date(now.getTime() + days * DAY_MS)),
    fixedIn: { windows: null, android: null, engine: null },
    failures,
  })
}

/** With the same rules as the apps, so that they never ignore a notice that was published. */
function check(notice: object): Outage {
  const { data, error } = noticeFileSchema.safeParse({ version: 1, notice })
  if (data?.notice) return data.notice
  const problems = error?.issues.map(
    ({ path, message }) => `${path.slice(1).join('.')}: ${message}`,
  )
  throw new Error(`The apps would ignore this notice.\n${problems?.join('\n')}\n\n${USAGE}`)
}

export function main(root: string, args: string[]): void {
  const file = join(root, '../notice.json')
  const { notice } = noticeFileSchema.parse(JSON.parse(readFileSync(file, 'utf8')))
  if (args.length === 0) {
    console.log(notice ? JSON.stringify(notice, null, 2) : 'There is no notice.')
    console.log(`\n${USAGE}`)
    return
  }
  try {
    const next = changeNotice(notice, args, new Date())
    writeFileSync(file, `${JSON.stringify({ version: 1, notice: next }, null, 2)}\n`)
    console.log(
      next
        ? `${outageTitle(next)}\n${outageText(next)}\nLast day: ${next.until}`
        : 'The notice was removed.',
    )
    console.log('\nPeople see the change when notice.json is on main. See docs/maintenance.md.')
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
