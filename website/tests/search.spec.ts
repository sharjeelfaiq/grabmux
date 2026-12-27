import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import sharp from 'sharp'

/**
 * What search engines and AI tools read from the finished pages in out/ (GM-427). Every rule holds
 * for every page. What still breaks one stands in KNOWN, with the ticket that takes it out.
 */
const out = path.join(import.meta.dirname, '../out')
const ADDRESS = 'https://grabmux.app'
const { newest, android } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '../src/generated/releases.json'), 'utf8'),
) as { newest: { version: string }; android: { version: string } | null }

/** The error page and the page for a camera are kept out of search. */
const pages = readdirSync(out, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html') && !/^(404|_not-found|connect)/.test(file))
  .map((file) => ({
    address: `/${file.replaceAll('\\', '/').replace(/(^index)?\.html$/, '')}`,
    html: readFileSync(path.join(out, file), 'utf8'),
  }))

const KNOWN = [
  '/help/not-public: its title has 68 characters', // GM-375
  '/licences: fewer than two other pages name it in their text', // GM-382
  '/privacy: fewer than two other pages name it in their text', // GM-382
  '/releases: fewer than two other pages name it in their text', // GM-382
  '/reliability: fewer than two other pages name it in their text', // GM-382
  '/sites: fewer than two other pages name it in their text', // GM-382
  '/terms: fewer than two other pages name it in their text', // GM-382
]
/** Until GM-382, most messages are named only by the list of all messages. */
const mayHaveFewLinks = (address: string) => address.startsWith('/help/')

test('every page tells search engines what they need', async ({ page }) => {
  const read = await page.evaluate(
    (all) =>
      all.map(({ address, html }) => {
        const site = new DOMParser().parseFromString(html, 'text/html')
        const content = (name: string) =>
          site
            .querySelector(`meta[name="${name}"], meta[property="${name}"]`)
            ?.getAttribute('content') ?? ''
        return {
          address,
          language: site.documentElement.lang,
          title: site.title,
          description: content('description'),
          robots: content('robots'),
          canonical: site.querySelector('link[rel=canonical]')?.getAttribute('href') ?? '',
          shared: ['og:url', 'og:title', 'og:description', 'og:image'].map(content),
          card: content('twitter:card'),
          headings: [...site.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((heading) => ({
            level: Number(heading.tagName[1]),
            text: heading.textContent.trim(),
          })),
          pictures: [...site.querySelectorAll('img')].map((img) => ({
            file: img.getAttribute('src'),
            isDescribed: img.hasAttribute('alt'),
            hasSize: img.hasAttribute('width') && img.hasAttribute('height'),
          })),
          links: [...site.querySelectorAll('main a[href^="/"]')].map(
            (link) => link.getAttribute('href')!.replace(/#.*/, '') || '/',
          ),
          facts: [...site.querySelectorAll('script[type="application/ld+json"]')].map(
            (script) => script.textContent,
          ),
        }
      }),
    pages,
  )

  const found: string[] = []
  for (const one of read) {
    const say = (problem: string) => found.push(`${one.address}: ${problem}`)
    const address = one.address === '/' ? ADDRESS : ADDRESS + one.address

    if (one.language !== 'en') say(`its language is "${one.language}"`)
    if (one.robots) say(`it says "${one.robots}" to robots`)
    if (one.canonical !== address) say(`its canonical address is "${one.canonical}"`)
    if (one.title.length < 15 || one.title.length > 65)
      say(`its title has ${one.title.length} characters`)
    if (one.description.length < 120 || one.description.length > 160)
      say(`its description has ${one.description.length} characters`)
    if (!/[.)]$/.test(one.description)) say('its description ends in the middle of a sentence')

    const [url, title, description, image] = one.shared
    if (url !== address || title !== one.title || description !== one.description)
      say('what is shown when it is shared differs from the page')
    if (one.card !== 'summary_large_image') say('it has no card for sharing')
    const { width, height } = await sharp(path.join(out, image!.replace(ADDRESS, ''))).metadata()
    if (width !== 1200 || height !== 630) say(`its sharing picture is ${width}x${height}`)

    const levels = one.headings.map(({ level }) => level)
    if (levels.filter((level) => level === 1).length !== 1) say('it has not one main heading')
    if (levels.some((level, place) => level > (levels[place - 1] ?? 0) + 1))
      say('its headings leave out a level')
    // Under another heading, the same words may stand again, like "Updates" for each system.
    const above: string[] = []
    const texts = one.headings.map(({ level, text }) => {
      above[level] = text
      return above.slice(1, level + 1).join(', ')
    })
    for (const text of new Set(texts)) {
      const count = texts.filter((other) => other === text).length
      if (count > 1) say(`the heading "${text}" is there ${count} times`)
    }
    for (const { file, isDescribed, hasSize } of one.pictures)
      if (!isDescribed || !hasSize) say(`the picture ${file} has no description or size`)

    const sources = read.filter(
      (other) => other !== one && other.links.includes(one.address),
    ).length
    if (one.address !== '/' && sources < 2 && !mayHaveFewLinks(one.address))
      say('fewer than two other pages name it in their text')

    // Nobody has rated Grabmux, so nothing may look like it.
    if (/"(aggregateRating|review\w*|interactionStatistic)"/.test(one.facts.join('')))
      say('its facts have a rating, a review or a number of users')
    for (const [, version] of one.facts.join('').matchAll(/"softwareVersion":"(.*?)"/g))
      if (![newest.version, android?.version].includes(version))
        say(`its facts name version ${version}`)
    for (const facts of one.facts) expect(() => JSON.parse(facts), one.address).not.toThrow()
  }
  // GitHub also builds the pages with older releases, where not all of KNOWN can be found.
  expect(found.filter((problem) => !KNOWN.includes(problem))).toEqual([])
})
