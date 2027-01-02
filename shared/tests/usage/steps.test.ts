import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { aboutFunction, FUNCTIONS } from '@shared/facts/app/functions'
import { NAMED_FUNCTIONS } from '@shared/facts/usage/functions'
import { USAGE_KEY } from '@shared/facts/usage/key'
import { QUESTION } from '@shared/facts/usage/question'
import { ALL_STEPS, FUNCTION_STEP, STEPS, stepSchema, stepText } from '@shared/facts/usage/steps'

const read = (file: string) =>
  readFileSync(join(import.meta.dirname, '../../..', file), 'utf8').replace(/\s+/g, ' ')
const names = NAMED_FUNCTIONS.map((id) => `"${aboutFunction(id).name}"`)

it('has no key before the owner gives one', () => {
  expect(USAGE_KEY).toBe('')
})

it('names every step, value and function in docs/security.md', () => {
  const page = read('docs/security.md')
  for (const line of ALL_STEPS) expect(page).toContain(`- ${line}`)
  expect(page).toContain(`These functions have a name there: ${names.join(', ')}.`)
})

it('names every step and value on the privacy page before there is a key', () => {
  const page = read('website/src/app/privacy/page.tsx')
  if (!USAGE_KEY && !page.includes('PostHog')) return
  expect(page).toContain('PostHog')
  for (const step of Object.values(STEPS)) {
    expect(page).toContain(step.text)
    for (const value of 'values' in step ? Object.values(step.values) : []) {
      expect(page).toContain(value)
    }
  }
  expect(page).toContain(FUNCTION_STEP)
})

it('has the same words in the question everywhere', () => {
  // A change of the question or of the steps needs a new number, because people said yes to the old words.
  expect({ ...QUESTION, steps: ALL_STEPS }).toMatchInlineSnapshot(`
    {
      "after": 3,
      "no": "No thanks",
      "steps": [
        "Grabmux was opened",
        "A link was added: with Paste, with Share, from a copied link, from the search, from another program",
        "The choices for a video were shown",
        "Download was pressed: for a video, for only the sound",
        "A download ended: saved, stopped by you, failed because of the site, failed because of this device or its connection, failed because of Grabmux",
        "A saved video was used: watched, listened to, shared, made a favourite",
        "A function was opened: its name, like "Subtitles"",
      ],
      "text": "Can we see where Grabmux is hard to use? If you say yes, Grabmux sends which buttons you press and where you stop. It never sends your videos, links, searches or names. PostHog keeps this in Germany for one year.",
      "version": 1,
      "yes": "Yes, share",
    }
  `)
})

it('takes the steps of the list', () => {
  expect(stepSchema.safeParse({ step: 'opened' }).success).toBe(true)
  expect(stepText({ step: 'link', value: 'paste' })).toBe('A link was added: with Paste')
  expect(stepText({ step: 'function', value: 'sponsors' })).toBe(
    'A function was opened: Sponsor parts',
  )
})

const secrets = [
  'https://www.youtube.com/watch?v=works_10000',
  'works_10000',
  'Kites over the hill',
  'YouTube',
  'youtube.com',
  'C:\\Users\\eva\\Videos\\Kites.mp4',
  'ERROR: [youtube] works_10000: Video unavailable',
  '',
  7,
  null,
  { text: 'Kites' },
]
it.each(secrets)('refuses %j in every place', (secret) => {
  const steps: object[] = ['link', 'download', 'ended', 'used', 'function'].map((step) => ({
    step,
    value: secret,
  }))
  steps.push({ step: secret }, { step: 'opened', value: secret }, { step: 'choices', more: secret })
  steps.push({ step: 'link', value: 'paste', link: secret }, { step: 'used', value: [secret] })
  steps.push({ step: 'function', value: 'search', words: secret })
  for (const step of steps) expect(stepSchema.safeParse(step).success).toBe(false)
})

it('never names what is not in the list of functions', () => {
  for (const value of ['kids', 'toString', '__proto__', 'watchedReels']) {
    expect(stepSchema.safeParse({ step: 'function', value }).success).toBe(false)
  }
  const known = Object.keys(FUNCTIONS)
  expect(NAMED_FUNCTIONS.filter((id) => !known.includes(id))).toEqual([])
})
