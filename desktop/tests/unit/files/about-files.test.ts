import { expect, it } from 'vitest'
import {
  descriptionIn,
  descriptionText,
  detailsFile,
  factsOf,
  linkFile,
} from '@shared/backend/files/about-files'
import { parseDetails } from '@shared/backend/video/parse-details'
import { sample } from '../samples'

const about = (changes: object = {}) => {
  const info = JSON.parse(sample('4k.json')) as { formats: object[] }
  const json = JSON.stringify({ ...info, ...changes })
  const read = parseDetails(json)
  if (read.status !== 'ok') throw new Error('The sample could not be read')
  return factsOf({ ...read.details, title: 'Red kites', channel: 'Birds' }, read.infoJson)
}

it('writes a text that says where the video came from', () => {
  const facts = about({
    description: 'First line\r\nhttps://example.org\r\n\r\n',
    upload_date: '20261224',
  })
  expect(descriptionText(facts)).toBe(
    `Red kites\nBirds\n2026-12-24\n${facts.link}\n\nFirst line\nhttps://example.org\n`,
  )
  expect(facts.link).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/)
  // Without a description, the rest is still worth keeping.
  expect(descriptionText(about({ description: null }))).toContain(facts.link)
})

it('puts the words of a post below each of its videos that has none of its own', () => {
  const post = JSON.parse(sample('instagram-post.json')) as { entries: object[] }
  const entries = post.entries.map((entry, index) => ({
    ...entry,
    description: index === 1 ? 'Only this one' : undefined,
  }))
  const json = JSON.stringify({ ...post, entries, description: 'Kites\n\nin the wind #kites' })
  const read = parseDetails(json, 'instagram')
  if (read.status !== 'ok') throw new Error('The sample could not be read')
  expect(read.post?.videos.map(({ infoJson }) => descriptionIn(infoJson))).toEqual([
    // The first of the three is a photo.
    'Only this one',
    'Kites\n\nin the wind #kites',
  ])
})

it('writes a file that opens the page in Windows', () => {
  const facts = about()
  expect(linkFile(facts)).toBe(`[InternetShortcut]\r\nURL=${facts.link}\r\n`)
})

it('writes the details for other programs', () => {
  const facts = about({ view_count: 1234, tags: ['kite', 'Wales'], duration: 217 })
  expect(JSON.parse(detailsFile(facts))).toEqual({
    ...{ title: 'Red kites', channel: 'Birds', site: 'YouTube', link: facts.link },
    ...{ published: facts.published, seconds: 217, views: 1234, tags: ['kite', 'Wales'] },
  })
  const unknown = about({ view_count: 'many', tags: null })
  expect(JSON.parse(detailsFile(unknown))).toMatchObject({ views: null, tags: [] })
})

it('keeps everything private out of all three', () => {
  const address = 'https://rr1.googlevideo.com/videoplayback?ip=203.0.113.7'
  const facts = about({
    ...{ url: address, cookies: 'SAPISID=secret-cookie', webpage_url: 'https://youtu.be/x?si=who' },
    http_headers: { Cookie: 'secret-cookie', 'User-Agent': 'secret-agent' },
    _filename: 'C:\\Users\\someone\\video.mp4',
  })
  const all = [descriptionText(facts), linkFile(facts), detailsFile(facts)].join('\n')
  expect(all).not.toMatch(/googlevideo|203\.0\.113|secret|someone|si=who|format/i)
})
