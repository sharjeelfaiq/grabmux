// Reads docs/breakages.json and counts the days that were lost. docs/breakages.md has the rule.
import { z } from 'zod'
import { SITE_IDS } from '@shared/facts/sites/sites'

const DAY_MS = 86_400_000
const day = z.iso.date()
const time = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\dZ$/)
const moment = z.union([day, time])
const link = (kind: string) =>
  z.string().regex(new RegExp(String.raw`^https://github\.com/yt-dlp/yt-dlp/${kind}/\d+$`))

const repairSchema = z.strictObject({
  link: link('pull'),
  /** When everybody could see it. Null when its work began before the fault. */
  ready: moment.nullable(),
  /** When yt-dlp took it. */
  approved: moment.nullable(),
  preview: z
    .string()
    .regex(/^\d{4}\.\d\d\.\d\d\.\d{6}$/)
    .nullable(),
  stable: z
    .string()
    .regex(/^\d{4}\.\d\d\.\d\d(\.\d+)?$/)
    .nullable(),
})

const breakageSchema = z.strictObject({
  site: z.enum(SITE_IDS),
  function: z.enum([
    'videos',
    'tracks',
    'lists',
    'clips',
    'recordings',
    'live',
    'subtitles',
    'stories',
  ]),
  partial: z.boolean(),
  note: z.string().min(1).max(100),
  /** The fault was never in a stable version. */
  onlyPreview: z.literal(true).optional(),
  /** "scope": full or partial was judged from the code. "repair": nobody says that it was this one. */
  unsure: z
    .array(z.enum(['scope', 'repair']))
    .min(1)
    .optional(),
  reports: z.array(link('issues')),
  reported: moment.nullable(),
  /** When Grabmux saw it. */
  noticed: moment.nullable(),
  /** Every try, the oldest first. The last one ended the breakage. */
  repairs: z.array(repairSchema),
})

const listSchema = z.strictObject({
  from: day,
  /** Everything was looked through until the end of this day. */
  to: day,
  /** Each stable version of yt-dlp with its time. The name of a Preview has its own. */
  stable: z.record(z.string(), time),
  breakages: z.array(breakageSchema),
})

export type BreakageList = z.infer<typeof listSchema>
export type Breakage = BreakageList['breakages'][number]
type Kind = 'stable' | 'preview'
type Span = readonly [start: number, end: number]

/** A day without a time counts as its noon, so it is wrong by half a day at most. */
const at = (moment: string) => Date.parse(moment.includes('T') ? moment : `${moment}T12:00Z`)

const previewTime = (version: string) =>
  Date.parse(version.replace(/^(\d+)\.(\d+)\.(\d+)\.(\d\d)(\d\d)(\d\d)$/, '$1-$2-$3T$4:$5:$6Z'))

const endOf = ({ to }: Pick<BreakageList, 'to'>): number => Date.parse(`${to}T00:00Z`) + DAY_MS

/** It begins with the first public sign: a report, a repair, or what Grabmux saw. */
export function startOf({ reported, noticed, repairs }: Breakage): number {
  const signs = [reported, noticed, ...repairs.map(({ ready }) => ready)]
  return Math.min(...signs.flatMap((sign) => (sign ? [at(sign)] : [])))
}

export const isOpen = ({ repairs, onlyPreview }: Breakage): boolean =>
  !repairs.at(-1)?.[onlyPreview ? 'preview' : 'stable']

/** From the first sign until people could have the last repair, or until the end of the list. */
function spanOf(list: BreakageList, breakage: Breakage, kind: Kind): Span | null {
  if (kind === 'stable' && breakage.onlyPreview) return null
  const { preview = null, stable = null } = breakage.repairs.at(-1) ?? {}
  const stableTime = stable ? Date.parse(list.stable[stable] ?? '') : endOf(list)
  const end = kind === 'preview' && preview ? previewTime(preview) : stableTime
  const start = Math.max(startOf(breakage), Date.parse(`${list.from}T00:00Z`))
  return end > start ? [start, end] : null
}

/** Days in which at least one of the spans was running. */
function daysIn(spans: readonly Span[], year: number): number {
  const [first, last] = [Date.UTC(year), Date.UTC(year + 1)]
  let sum = 0
  let reached = first
  for (const [start, end] of spans.toSorted(([one], [other]) => one - other)) {
    const stop = Math.min(end, last)
    sum += Math.max(0, stop - Math.max(start, reached))
    reached = Math.max(reached, stop)
  }
  return sum / DAY_MS
}

/**
 * What one site lost in a year. A day with two breakages counts once, and one with a full and a
 * partial breakage counts as full only.
 */
export function lostDays(
  list: BreakageList,
  site: string,
  year: number,
  kind: Kind,
): { full: number; partial: number } {
  const own = list.breakages.filter((breakage) => breakage.site === site)
  const spans = (some: readonly Breakage[]) =>
    some.flatMap((breakage) => {
      const span = spanOf(list, breakage, kind)
      return span ? [span] : []
    })
  const full = daysIn(spans(own.filter(({ partial }) => !partial)), year)
  return { full, partial: daysIn(spans(own), year) - full }
}

/** What the form alone does not show. */
function problemsOf(list: BreakageList, breakage: Breakage): string[] {
  const { reports, reported, noticed, repairs, onlyPreview } = breakage
  const problems: string[] = []
  if (reports.length > 0 !== (reported !== null))
    problems.push('a report needs its time, and a time its report')
  if (!reported && !noticed) problems.push('nobody reported or noticed it')
  if (startOf(breakage) >= endOf(list)) problems.push('it began after the last day of the list')
  for (const { link, ready, approved, preview, stable } of repairs) {
    const about = (text: string) => problems.push(`${link}: ${text}`)
    if (ready && approved && at(ready) > at(approved)) about('it was taken before it was ready')
    if (!approved && (preview ?? stable)) about('it is in a version, but was never taken')
    if (preview && approved && previewTime(preview) < at(approved)) about('the Preview is older')
    if (!stable) continue
    if (onlyPreview) about('a fault that only Preview had needs no stable version')
    const out = list.stable[stable]
    if (!out) about(`"stable" at the top has no ${stable}`)
    else if (approved && at(out) < at(approved)) about('the stable version is older')
  }
  return problems
}

/** Throws with everything that is wrong, for the person who wrote it. */
export function readList(text: string): BreakageList {
  const { data, error } = listSchema.safeParse(JSON.parse(text))
  if (!data) throw new Error(z.prettifyError(error))
  const problems = data.breakages.flatMap((breakage) =>
    problemsOf(data, breakage).map(
      (problem) => `${breakage.site}, ${breakage.reported ?? breakage.noticed}: ${problem}`,
    ),
  )
  if (problems.length > 0) throw new Error(problems.join('\n'))
  return data
}
