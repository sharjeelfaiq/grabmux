import { describe, expect, it } from 'vitest'
import { qualityChoiceSchema, qualityName, withSounds } from '../../src/facts/video/quality'
import {
  soundName,
  usualSound,
  wantedSounds,
  type SoundTrack,
} from '../../src/facts/video/sound-languages'

const track = (id: string, name: string, kind: SoundTrack['kind']): SoundTrack => ({
  ...{ id, name, kind },
  estimatedBytes: null,
})
const english = track('en-US', 'English (US)', 'original')
const german = track('de', 'German', 'machine')
const described = track('hi-desc', 'Hindi', 'described')
const all = [english, german, described]

describe('the languages of the sound', () => {
  it('finds a language whatever its region, in the order of the wishes', () => {
    expect(wantedSounds(all, ['de-DE', 'en'])).toEqual({ found: [german, english], missing: [] })
  })

  it('names those that are missing', () => {
    expect(wantedSounds(all, ['fr', 'de'])).toEqual({ found: [german], missing: ['fr'] })
    expect(wantedSounds([], ['fr'])).toEqual({ found: [], missing: ['fr'] })
  })

  it('takes one with descriptions only if it was chosen itself', () => {
    expect(wantedSounds(all, ['hi']).found).toEqual([])
    expect(wantedSounds(all, ['hi-desc']).found).toEqual([described])
  })

  it('takes each track once', () => {
    expect(wantedSounds(all, ['en', 'en-US']).found).toEqual([english])
  })

  it('knows the usual one only if the site says it', () => {
    expect(usualSound(all)).toBe(english)
    expect(usualSound([german])).toBe(german)
    expect(usualSound([german, described])).toBeUndefined()
  })

  it('says what each track is', () => {
    expect(all.map(soundName)).toEqual([
      'English (US) (original)',
      'German (dubbed by machine)',
      'Hindi (with descriptions)',
    ])
  })

  it('belongs to a choice and its name', () => {
    const choice = withSounds({ kind: 'best', container: 'mp4' }, ['de', 'hi-desc'])
    expect(qualityName(choice)).toBe(
      'Best quality (MP4), German and Hindi (with descriptions) sound',
    )
    expect(withSounds(choice, [])).toEqual({ kind: 'best', container: 'mp4' })
  })

  it('refuses what yt-dlp would read as a filter', () => {
    const of = (id: string) => qualityChoiceSchema.safeParse({ kind: 'best', sounds: [id] }).success
    expect(of('pt-BR')).toBe(true)
    expect(of('de]+ba[x=1')).toBe(false)
  })
})
