import { describe, expect, it } from 'vitest'
import { FAILURE_TEXTS, UNTESTED_TEXTS } from '@shared/facts/problems/failure-texts'
import { failureMessage, type FailureKind } from '@shared/facts/problems/failures'
import { NO_NETWORK, PROBLEMS } from '@shared/backend/send/problems'
import { DETAILS_GONE, FILE_GONE } from '@shared/facts/problems/same-words'

/** The rules of docs/messages.md. */
const MOST_IN_TITLE = 45
const MOST_IN_MESSAGE = 140
const BANNED =
  /\bmake room\b|\b(?:invalid|failed|oops|sorry|please)\b|yt-dlp|FFmpeg|FFprobe|Deno|[!\u2014]/i

const sentences = (text: string) => text.split(/[.?](?:\s|$)/).filter(Boolean).length

const all = [
  ...Object.entries(FAILURE_TEXTS),
  ...Object.entries(UNTESTED_TEXTS).map(([kind, text]) => [`untested ${kind}`, text] as const),
]

describe('the answers for what went wrong', () => {
  it.each(all)('say what happened, why and what to do, briefly: %s', (_kind, text) => {
    expect(text.title.length).toBeGreaterThan(0)
    expect(text.title.length).toBeLessThanOrEqual(MOST_IN_TITLE)
    expect(text.title).not.toMatch(/[.!]$/)
    expect(text.message.length).toBeGreaterThan(0)
    expect(text.message.length).toBeLessThanOrEqual(MOST_IN_MESSAGE)
    expect(sentences(text.message)).toBeLessThanOrEqual(2)
    expect(text.next).toBeTruthy()
    expect(`${text.title} ${text.message}`).not.toMatch(BANNED)
  })

  it.each([
    { kind: 'extraction', engineUpdate: 'preview' },
    { kind: 'age-check', signIn: 'not-accepted' },
  ] satisfies { kind: FailureKind; engineUpdate?: 'preview'; signIn?: 'not-accepted' }[])(
    'stay brief with what is known besides: $kind',
    (failure) => {
      const text = failureMessage({ log: null, ...failure })
      expect(text.length).toBeLessThanOrEqual(MOST_IN_MESSAGE)
      expect(sentences(text)).toBeLessThanOrEqual(2)
    },
  )

  it.each(Object.values({ ...PROBLEMS, ...NO_NETWORK }))('are brief about sending: %s', (text) => {
    expect(text.length).toBeLessThanOrEqual(MOST_IN_MESSAGE)
    expect(sentences(text)).toBeLessThanOrEqual(2)
    expect(text).not.toMatch(BANNED)
  })

  it('have the same words for the same thing', () => {
    for (const text of [DETAILS_GONE, FILE_GONE]) {
      expect(text.length).toBeLessThanOrEqual(MOST_IN_MESSAGE)
      expect(sentences(text)).toBeLessThanOrEqual(2)
    }
  })
})
