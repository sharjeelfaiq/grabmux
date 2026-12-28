import { z } from 'zod'
import type { FailureKind } from './failures'

// notice.json at the top of the repository tells users about a problem that everyone has, like a
// site that changed something. The apps and the website read it. docs/maintenance.md says how to
// write one. Whatever is in the file is only ever shown as text.

/** The real file has a few hundred characters. */
export const MAX_NOTICE_FILE = 4000
/** A forgotten notice ends by itself. */
export const MAX_NOTICE_DAYS = 60
const DAY_MS = 86_400_000

/** Plain English words. No line breaks, no addresses and nothing that a program could read. */
const plainText = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9 .,;:!?'()%-]+$/)
    .refine((text) => !/[a-z]\.[a-z]/i.test(text), 'It has a web address in it')
const version = z
  .string()
  .max(30)
  .regex(/^\d+(\.\d+){1,3}$/)
  .nullable()

const outageSchema = z
  .object({
    /** Another notice has another one, so that closing this one does not hide the next. */
    id: z.string().regex(/^[a-z0-9-]{1,40}$/),
    site: plainText(30),
    /** What does not work, as a sentence. */
    fails: plainText(200),
    since: z.iso.date(),
    /** The last day on which it is shown. */
    until: z.iso.date(),
    /** The first version without the problem: of Grabmux for each system, or of yt-dlp. */
    fixedIn: z.object({ windows: version, android: version, engine: version }),
    /** The kinds of failure that it explains. A kind that this version does not know is no harm. */
    failures: z.array(z.string().max(30)).min(1).max(20),
  })
  .refine(({ since, until }) => {
    const days = (Date.parse(until) - Date.parse(since)) / DAY_MS
    return days >= 0 && days <= MAX_NOTICE_DAYS
  }, `It must end within ${MAX_NOTICE_DAYS} days`)
export type Outage = z.infer<typeof outageSchema>

/** Fields may be added without a new number. Apps leave out a file with a number they don't know. */
export const noticeFileSchema = z.object({
  version: z.literal(1),
  notice: outageSchema.nullable(),
})

/** Null when there is no notice, and also when the file is damaged. */
export function readNotice(text: string): Outage | null {
  if (text.length > MAX_NOTICE_FILE) return null
  try {
    return noticeFileSchema.safeParse(JSON.parse(text)).data?.notice ?? null
  } catch {
    return null
  }
}

export const isOver = ({ until }: Pick<Outage, 'until'>, now: Date): boolean =>
  now.toISOString().slice(0, 10) > until

/** What one app shows. It is made from a notice for the versions that this user has. */
export const outageNewsSchema = z.object({
  id: z.string(),
  site: z.string(),
  fails: z.string(),
  since: z.string(),
  /** What brings the fix, if it is out. */
  fix: z.object({ name: z.enum(['engine', 'app']), version: z.string() }).nullable(),
  failures: z.array(z.string()),
  /** The user closed it. It stays in the messages of the failures that it explains. */
  isClosed: z.boolean(),
})
export type OutageNews = z.infer<typeof outageNewsSchema>

export const explains = (news: OutageNews | null, kind: FailureKind): news is OutageNews =>
  news !== null && news.failures.includes(kind)

const MONTHS =
  'January February March April May June July August September October November December'.split(' ')

/** 2026-12-25 becomes 25 December 2026. */
export function longDay(day: string): string {
  const [year, month, date] = day.split('-').map(Number)
  return `${date} ${MONTHS[(month ?? 1) - 1]} ${year}`
}

export const outageTitle = ({ site }: Pick<Outage, 'site'>): string => `Known problem with ${site}`

export const outageText = ({ fails, since }: Pick<Outage, 'fails' | 'since'>): string =>
  `${fails} This began on ${longDay(since)} and has nothing to do with your device.`

export function outageFix({ fix }: OutageNews): string {
  if (!fix) return 'There is no fix yet.'
  return fix.name === 'engine'
    ? `The download engine yt-dlp ${fix.version} fixes it. Look for the update in Settings.`
    : `Grabmux ${fix.version} fixes it. Look for the new version in Settings.`
}
