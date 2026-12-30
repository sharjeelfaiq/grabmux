import { expect, it } from 'vitest'
import { siteSchema } from '../../src/facts/sites/site-schema'
import { isUntested, nameOfSite, siteOf } from '../../src/facts/sites/sites'
import { checkAnyLink } from '../../src/facts/sites/untested-link'
import {
  checkVideoLink,
  cleanLink,
  linkFromAddress,
  linkTo,
  readSeveralLinks,
} from '../../src/facts/sites/video-link'

it.each([
  ['https://films.example/kites/red', 'films.example/kites/red'],
  ['films.example/watch?v=1', 'films.example/watch?v=1'],
  ['http://www.films.example/Red.mp4#t=5', 'www.films.example/Red.mp4'],
  [' https://films.example/a?utm_source=x&id=7&fbclid=abc ', 'films.example/a?id=7'],
  ['https://kites.tumblr.com/post/900000001', 'kites.tumblr.com/post/900000001'],
])('takes %s of a site that nobody tested', (text, page) => {
  const check = checkAnyLink(text)
  expect(check).toEqual({ ok: true, id: `other:${page}`, url: `https://${page}` })
  if (!check.ok) return
  expect(isUntested(check.id)).toBe(true)
  expect(linkTo(check.id)).toBe(check.url)
  expect(linkTo(`${check.id}#2`)).toBe(check.url)
  // Checking its own link again changes nothing.
  expect(checkAnyLink(check.url)).toEqual(check)
})

it('names such a site by its address, also where only the names of sites are allowed', () => {
  const site = siteOf('other:www.films.example/kites/red')
  expect(site).toBe('films.example')
  expect(nameOfSite(site)).toBe('films.example')
  for (const good of ['films.example', 'youtube', 'xn--bcher-kva.example']) {
    expect(siteSchema.safeParse(good).success).toBe(true)
  }
  for (const bad of ['', 'films', 'toString', '__proto__', 'a b.example', '<b>.example', 7]) {
    expect(siteSchema.safeParse(bad).success).toBe(false)
  }
})

it.each([
  'http://192.168.1.1/video',
  'https://127.0.0.1/video',
  'https://2130706433/video',
  'https://0x7f.1/video',
  'https://localhost/video',
  'https://router.lan/video',
  'https://nas.local/video',
  'https://printer.home.arpa/video',
  'https://files.internal/video',
  'https://films.example:8443/video',
  'https://eva:secret@films.example/video',
  'https://[::1]/video',
  'https://intranet/video',
  'file:///C:/Users/eva/video.mp4',
  'ftp://films.example/video.mp4',
  'javascript:alert(1)',
  'ytsearch:red kites',
])('refuses %s', (text) => {
  expect(checkAnyLink(text).ok).toBe(false)
})

it('says why, and wants the page of one video', () => {
  const said = (text: string) => {
    const check = checkAnyLink(text)
    return check.ok ? '' : check.message
  }
  expect(said('https://router.lan/video')).toContain('not on the public internet')
  expect(said('https://films.example/')).toContain('opens a whole website')
  expect(said(`https://films.example/${'a'.repeat(1000)}`)).toContain('too long')
  // The sites that Grabmux knows keep their own answers.
  expect(said('https://www.youtube.com/feed/library')).not.toContain('films')
  expect(checkAnyLink('https://youtu.be/aqz-KE-bpKQ')).toMatchObject({ id: 'aqz-KE-bpKQ' })
})

it('takes them only from the user, never from other programs or a list of links', () => {
  const link = 'https://films.example/kites/red'
  expect(checkVideoLink(link).ok).toBe(false)
  expect(cleanLink(link)).toBeUndefined()
  expect(linkFromAddress(`grabmux://open/${encodeURIComponent(link)}`)).toBeUndefined()
  expect(readSeveralLinks(`${link}\nhttps://youtu.be/aqz-KE-bpKQ`)).toMatchObject({
    links: ['https://www.youtube.com/watch?v=aqz-KE-bpKQ'],
    refused: [{ text: link }],
  })
})
