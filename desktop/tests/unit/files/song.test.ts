import { beforeEach, expect, it, vi } from 'vitest'
import type { Video } from '@shared/api'
import { songDetailsOf } from '@shared/backend/files/file-details'
import { songIn } from '@shared/backend/files/song'
import { videoForPage } from '@shared/backend/video/video-for-page'
import { qualityName } from '@shared/facts/video/quality'
import { sampleDetails } from '../samples'

vi.stubGlobal('grabmux', {
  onDownloadEvent: () => undefined,
  onQueueChange: () => undefined,
  onSettingsChange: () => undefined,
})
const { useAppStore } = await import('@shared/ui/app/app-store')
const { useVideoStore } = await import('@shared/ui/video/video-store')
const { chosenIn, toChoices } = await import('@shared/ui/video/choices')
const { songChoices } = await import('@shared/ui/files/song-choices')

const about = (title: string, channel: string | null = 'Someone', durationSeconds = 200) => ({
  ...{ title, channel, durationSeconds },
})
const MUSIC = { categories: ['Music'] }
const plain = { album: '', track: null, releasedOn: null }

it('takes over everything that the site says about a song', () => {
  const json = {
    ...{ track: 'Red Kites', artists: ['Kite Club', 'Ana'], album: 'Hills' },
    ...{ track_number: 3, release_year: 1987, release_date: '19871112' },
  }
  const full = {
    ...{ title: 'Red Kites', artist: 'Kite Club, Ana', album: 'Hills' },
    ...{ track: 3, releasedOn: '1987-11-12' },
  }
  const title = 'Kite Club - RED KITES (Official Video)'
  expect(songIn(json, 'youtube', about(title))).toEqual(full)
  expect(songIn(json, 'soundcloud', about('Red Kites'))).toEqual(full)
  // The text of a post is not the name of its music.
  const post = songIn(json, 'tiktok', about('My weekend'))
  expect(post).toEqual({ ...full, title: 'My weekend' })
})

it('uses what there is when something is missing', () => {
  const some = { track: 'Red Kites', artist: 'Kite Club', release_year: 1987 }
  expect(songIn(some, 'youtube', about('Red Kites', 'Kite Club - Topic'))).toEqual({
    ...{ title: 'Red Kites', artist: 'Kite Club', album: '' },
    ...{ track: null, releasedOn: '1987' },
  })
  expect(songIn({}, 'youtube', about('Red Kites', 'Kite Club - Topic'))).toEqual({
    ...{ title: 'Red Kites', artist: 'Kite Club' },
    ...plain,
  })
  expect(songIn({}, 'reddit', about('A walk', null))).toEqual({
    ...{ title: 'A walk', artist: '' },
    ...plain,
  })
})

it('does not believe details about something else, or of a wrong kind', () => {
  const music = { track: 'Red Kites', artist: 'Kite Club', album: 'Hills' }
  const walk = { title: 'A walk in the hills', artist: 'Someone', ...plain }
  // The song is only heard in this video.
  expect(songIn(music, 'youtube', about('A walk in the hills'))).toEqual(walk)
  const spoken = { ...music, track: 'original sound - someone' }
  expect(songIn(spoken, 'tiktok', about('A walk in the hills'))).toEqual(walk)
  expect(songIn(music, 'mixcloud', about('A walk in the hills'))).toEqual(walk)
  const wrong = { track: 5, artists: 'x', album: {}, track_number: -1, release_date: 'soon' }
  expect(songIn(wrong, 'youtube', about('A walk in the hills'))).toEqual(walk)
  expect(songIn(null, 'youtube', about('A walk in the hills'))).toEqual(walk)
})

it.each([
  // The channel has the name of the artist.
  ['Adele - Hello (Official Music Video)', 'AdeleVEVO', {}, 'Adele', 'Hello'],
  ['Hello \u2013 Adele [HD]', 'Adele', {}, 'Adele', 'Hello'],
  ['Adele feat. Ana - Hello (Live)', 'Adele', {}, 'Adele feat. Ana', 'Hello (Live)'],
  // It is a piece of music.
  ['Kite Club - Red Kites [Lyrics]', 'Best of songs', MUSIC, 'Kite Club', 'Red Kites'],
  // Nothing is sure here.
  ['Kite Club - Red Kites', 'Best of songs', {}, 'Best of songs', 'Kite Club - Red Kites'],
  ['A - B - C', 'Best of songs', MUSIC, 'Best of songs', 'A - B - C'],
  ['Self-made kites', 'Best of songs', MUSIC, 'Best of songs', 'Self-made kites'],
  ['- Red Kites', 'Best of songs', MUSIC, 'Best of songs', '- Red Kites'],
])('splits a title only if it is clear: %s', (title, channel, json, artist, song) => {
  expect(songIn(json, 'youtube', about(title, channel))).toEqual({ title: song, artist, ...plain })
})

it('leaves long music alone, like three hours to relax', () => {
  const long = about('Relaxing Music - 3 Hours', 'Quiet', 10_800)
  expect(songIn(MUSIC, 'youtube', long)).toMatchObject({ title: long.title, artist: 'Quiet' })
})

const details = {
  ...sampleDetails('4k'),
  publishedOn: '2026-12-25',
  song: { title: 'Red Kites', artist: 'Kite Club', album: '', track: null, releasedOn: null },
}
const album = { list: 'Hills', number: null, album: { name: 'Hills', track: 7 } }

it('writes the place in an album, unless the site knows it better', () => {
  const written = songDetailsOf(details, undefined, album)
  expect(written).toMatchObject({ title: 'Red Kites', channel: 'Kite Club', album: 'Hills' })
  expect(written).toMatchObject({ track: 7, publishedOn: '2026-12-25' })
  const known = { ...details.song, album: 'Seas', track: 2, releasedOn: '1987' }
  const own = songDetailsOf({ ...details, song: known }, undefined, album)
  expect(own).toMatchObject({ album: 'Seas', track: 2, publishedOn: '1987' })
  // A playlist is not an album.
  const list = songDetailsOf(details, undefined, { list: 'Mine', number: '07' })
  expect(list).not.toHaveProperty('album')
  expect(list).not.toHaveProperty('track')
})

it('writes what the user has corrected, also when that is nothing', () => {
  const corrected = { title: 'Blue Kites', artist: '', album: 'Seas' }
  expect(songDetailsOf(details, corrected, undefined)).toMatchObject({
    ...{ title: 'Blue Kites', channel: null, album: 'Seas' },
  })
})

const video: Video = videoForPage(details, false)
const store = () => useVideoStore.getState()
const choices = () => songChoices(video, store())
beforeEach(() =>
  useVideoStore.setState({
    quality: { kind: 'audio' },
    song: null,
    extras: [],
    isWithoutVideo: false,
  }),
)

it('lets the user correct a sound file, and nothing else', () => {
  expect(choices()).toMatchObject({ text: 'Kite Club, Red Kites', reset: null })
  expect(chosenIn(store(), video).quality).toEqual({ kind: 'audio' })
  choices()!.fields[0]!.change(' Blue Kites ')
  choices()!.fields[2]!.change('Seas')
  const { quality } = chosenIn(store(), video)
  const song = { title: 'Blue Kites', artist: 'Kite Club', album: 'Seas' }
  expect(quality).toEqual({ kind: 'audio', song })
  expect(qualityName(quality)).toBe('Audio only')
  expect(toChoices({ quality }, video).song).toEqual(song)
  // Without a title, there is still the one of the site.
  choices()!.fields[0]!.change('  ')
  expect(choices()!.text).toBe('Kite Club, Red Kites')
  choices()!.reset!()
  expect(chosenIn(store(), video).quality).toEqual({ kind: 'audio' })

  store().chooseQuality({ kind: 'best' })
  expect(choices()).toBeNull()
})

it('offers nothing when no details are written', () => {
  const { settings } = useAppStore.getState()
  useAppStore.setState({ settings: { fileDetails: false } as never })
  expect(choices()).toBeNull()
  useAppStore.setState({ settings })
})
