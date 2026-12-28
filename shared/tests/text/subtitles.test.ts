import { expect, it } from 'vitest'
import { LANGUAGES } from '../../src/facts/text/language-names'
import { subtitleChoiceSchema, trackName, usualTracks } from '../../src/facts/text/subtitles'

const real = (id: string) => ({ id, name: id, isAutomatic: false })
const automatic = (id: string) => ({ id, name: id, isAutomatic: true })
const idsOf = (tracks: { id: string }[]) => tracks.map(({ id }) => id)

it.each([
  ['en', ['en', 'en-orig'], 'en'],
  ['en', ['de', 'en-orig'], 'en-orig'],
  ['pt', ['pt-BR'], 'pt-BR'],
  // TikTok, X and YouTube each have their own way to write a language.
  ['en', ['ara-SA', 'eng-US'], 'eng-US'],
  ['es', ['en_US', 'es_MX'], 'es_MX'],
  ['he', ['iw'], 'iw'],
  ['no', ['nb'], 'nb'],
  ['fil', ['fil'], 'fil'],
])('finds %s among %j', (language, ids, id) => {
  const tracks = ids.map((one) => (one.endsWith('-orig') ? automatic(one) : real(one)))
  const { found, missing } = usualTracks(tracks, [language])
  expect(idsOf(found)).toEqual([id])
  expect(missing).toEqual([])
})

it('names the languages that a video does not have', () => {
  const { found, missing } = usualTracks([real('en'), real('x')], ['hi', 'en', 'de'])
  expect(idsOf(found)).toEqual(['en'])
  expect(missing).toEqual(['Hindi', 'German'])
})

it('can find every language that Settings offer', () => {
  for (const { value } of LANGUAGES) {
    expect(idsOf(usualTracks([real(value)], [value]).found)).toEqual([value])
  }
  expect(LANGUAGES.filter(({ label }) => label === 'Norwegian')).toHaveLength(1)
})

it('says who made a track', () => {
  expect(trackName(real('en'))).toBe('en')
  expect(trackName(automatic('en'))).toBe('en (automatic)')
  expect(trackName({ ...automatic('de'), isTranslated: true })).toBe('de (machine translation)')
})

it('still reads a choice from before there were formats', () => {
  const before = { languages: ['en'], embed: true }
  expect(subtitleChoiceSchema.parse(before)).toEqual(before)
  expect(subtitleChoiceSchema.safeParse({ ...before, format: 'exe' }).success).toBe(false)
})
