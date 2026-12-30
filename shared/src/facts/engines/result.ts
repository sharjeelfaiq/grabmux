import { z } from 'zod'
import { FAILURES, type FailureKind } from '@shared/facts/problems/failures'

// The results of the 50-video test for the page /reliability of the website. docs/reliability.md
// explains the test. There is no place here for a link, a title, a log or any other free text.

const version = z.string().regex(/^\d+(\.\d+){1,3}$/)
const kinds = Object.keys(FAILURES) as [FailureKind, ...FailureKind[]]

export const resultSchema = z
  .strictObject({
    app: z.enum(['Windows', 'Android']),
    /** The day on which the test ended. */
    date: z.iso.date(),
    appVersion: version,
    /** The version of yt-dlp. */
    engineVersion: version,
    connection: z.enum(['home', 'mobile']),
    /** Whether the test used a YouTube sign-in. */
    signedIn: z.boolean(),
    /** How many videos are in the list. */
    planned: z.int().positive(),
    saved: z.int().nonnegative(),
    /** Saved with a lower resolution than asked for, because YouTube did not offer that one. */
    savedLower: z.int().nonnegative(),
    /** 'other' is a file that is not what was asked for. */
    failures: z.array(
      z.strictObject({ kind: z.enum([...kinds, 'other']), count: z.int().positive() }),
    ),
    /** Why YouTube or the owner ended the test before the end of the list. */
    stopped: z.enum(['bot-check', 'rate-limit', 'other']).nullable(),
  })
  .refine(({ saved, savedLower }) => savedLower <= saved, 'More were saved lower than saved at all')
  .refine(
    (result) =>
      result.stopped ? triedOf(result) <= result.planned : triedOf(result) === result.planned,
    'The saved and failed videos do not add up to the planned ones',
  )
export type TestResult = z.infer<typeof resultSchema>
export const resultsSchema = z.array(resultSchema).min(1)

interface Counted {
  saved: number
  failures: { count: number }[]
}
export const triedOf = ({ saved, failures }: Counted): number =>
  failures.reduce((sum, { count }) => sum + count, saved)

export const reasonText = (kind: TestResult['failures'][number]['kind']): string =>
  kind === 'other' ? 'The file was not what was asked for' : FAILURES[kind].title

/** Newest first. A second result of the same app and day takes the place of the first. */
export function addResult(results: readonly TestResult[], result: TestResult): TestResult[] {
  const others = results.filter(({ app, date }) => app !== result.app || date !== result.date)
  return [result, ...others].sort((a, b) => b.date.localeCompare(a.date))
}
