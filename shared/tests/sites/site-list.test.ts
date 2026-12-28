import { afterEach, expect, it } from 'vitest'
import { brokenText, SITE_FACTS, triedText } from '../../src/facts/sites/site-list'
import { readListLink } from '../../src/facts/lists/list-link'
import { canRecord } from '../../src/facts/live/live'
import { SITE_IDS, type KnownSite } from '../../src/facts/sites/sites'

afterEach(() => void delete SITE_FACTS.tiktok.broken)

it('says for each site what works, what does not and whether it was tried', () => {
  expect(Object.keys(SITE_FACTS)).toEqual(SITE_IDS)
  for (const site of SITE_IDS) {
    const { works, not, signIn, tried } = SITE_FACTS[site]
    expect(works.length).toBeGreaterThan(0)
    expect(not.length).toBeGreaterThan(0)
    expect(signIn).toMatch(/\.$/)
    // Each part stands in a list, so none is a sentence.
    for (const part of [...works, ...not]) expect(part).not.toMatch(/\.$/)
    for (const day of Object.values(tried)) if (day) expect(day).toMatch(/^\d{4}-\d\d-\d\d$/)
  }
})

it('names what can be recorded as the app does', () => {
  for (const site of SITE_IDS) {
    const isNamed = SITE_FACTS[site].works.some((one) => one.startsWith('Running live streams'))
    expect(isNamed, site).toBe(canRecord(site))
  }
})

it('names lists that can be opened, and no others', () => {
  const lists: Partial<Record<KnownSite, string>> = {
    youtube: 'https://www.youtube.com/playlist?list=PLmadeUpList0000000000000000000001',
    tiktok: 'https://www.tiktok.com/@someone',
    vimeo: 'https://vimeo.com/channels/someone',
    dailymotion: 'https://www.dailymotion.com/user/someone',
    twitch: 'https://www.twitch.tv/someone/videos',
    kick: 'https://kick.com/someone/videos',
    soundcloud: 'https://soundcloud.com/someone/sets/something',
    bandcamp: 'https://someone.bandcamp.com/album/something',
    mixcloud: 'https://www.mixcloud.com/someone/playlists/something/',
  }
  const isList = /playlist|channel|profile|sets|album/i
  for (const site of SITE_IDS) {
    const isNamed = SITE_FACTS[site].works.some((one) => isList.test(one))
    expect(isNamed, site).toBe(site in lists)
    if (lists[site]) expect(readListLink(lists[site]), site).toBeDefined()
  }
})

it('never says that a site was tried when it was not', () => {
  expect(triedText('youtube', 'windows')).toBe('Last tried on 23 December 2026.')
  expect(triedText('reddit', 'windows')).toBe('Not tried with real videos yet.')
})

it('marks a site that has changed, with the day', () => {
  expect(brokenText('tiktok')).toBeNull()
  SITE_FACTS.tiktok.broken = { since: '2027-01-05', what: 'most videos cannot be read.' }
  expect(brokenText('tiktok')).toBe(
    'Known problem since 5 January 2027: most videos cannot be read.',
  )
})
