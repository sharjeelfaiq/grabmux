import { describe, expect, it } from 'vitest'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { soundChoices } from '@shared/ui/settings/settings-choices'
import { sampleDetails } from '../samples'

const video = videoForPage(sampleDetails('4k'), false)
const aac = { kind: 'audio', format: 'aac' } as const
const names = (one: typeof video) => soundChoices(one, aac).formats.map(({ label }) => label)

describe('the formats of the sound', () => {
  it('offers M4A when the site sends it, which is the same as AAC', () => {
    expect(names(video)).toEqual(['Original', 'M4A', 'MP3', 'Opus', 'FLAC', 'WAV'])
    // A preset may have asked for AAC.
    expect(soundChoices(video, aac).chosen).toBe('m4a')
  })

  it('offers to make AAC when the site does not send it', () => {
    const without = { ...video, audioM4a: null, ownSounds: {} }
    expect(names(without)).toEqual(['Original', 'MP3', 'Opus', 'AAC', 'FLAC', 'WAV'])
    expect(soundChoices(without, aac).chosen).toBe('aac')
    expect(soundChoices(without, aac).note).toContain('AAC is converted')
  })
})
