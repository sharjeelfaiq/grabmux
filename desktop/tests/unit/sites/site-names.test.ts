import { expect, it } from 'vitest'
import { siteNames } from '../../../scripts/site-names'

it('lists each site once, without broken, tested, unsuitable and made-up ones', () => {
  const all = [
    'youtube',
    'youtube:playlist',
    'TwitchClips',
    'Old (CURRENTLY BROKEN)',
    'generic',
    'Adults',
    'AdultsUser',
    'Films',
    'FilmsPlaylist',
    'films:season',
    'GoPro',
    'Go',
    'XiaoHongShu',
    'Lonely:Playlist',
    'BoxLive',
  ]
  const suitable = all.filter((line) => line !== 'Adults')
  expect(siteNames(all, suitable)).toEqual([
    'BoxLive',
    'Films',
    'Go',
    'GoPro',
    'Lonely',
    'XiaoHongShu',
  ])
})
