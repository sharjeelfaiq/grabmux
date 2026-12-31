import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import sharp from 'sharp'

/**
 * What search engines and AI tools read from the finished pages in out/ (GM-427). Every rule holds
 * for every page. What still breaks one stands in KNOWN, with the ticket that takes it out.
 */
const out = path.join(import.meta.dirname, '../out')
const ADDRESS = 'https://grabmux.app'
type AppFile = { version: string; url: string }
const { newest, android } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '../src/generated/releases.json'), 'utf8'),
) as { newest: AppFile; android: AppFile | null }

/** The error page and the page for a camera are kept out of search. */
const pages = readdirSync(out, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html') && !/^(404|_not-found|connect)/.test(file))
  .map((file) => ({
    address: `/${file.replaceAll('\\', '/').replace(/(^index)?\.html$/, '')}`,
    html: readFileSync(path.join(out, file), 'utf8'),
  }))

const KNOWN: string[] = []

type Thing = { '@type': string; '@id': string } & Record<string, unknown>
interface Shown {
  address: string
  title: string
  description: string
  text: string
  way: string
  heading: string
  written: string
  day: string
  addresses: string[]
}

/** The facts in the code of a page have to be the ones that it shows. */
function problemsOf(facts: string, shown: Shown, url: string) {
  const {
    address,
    title,
    description,
    text,
    way: shownWay,
    heading,
    written,
    day,
    addresses,
  } = shown
  const problems: string[] = []
  const say = (problem: string) => problems.push(`${address}: ${problem}`)
  const graph = (JSON.parse(facts) as { '@graph': Thing[] })['@graph']
  const of = (...types: string[]) => graph.filter((thing) => types.includes(thing['@type']))

  // Nobody has rated Grabmux, so nothing may look like it. The owner's address is private.
  const never = /"(aggregateRating|review\w*|interactionStatistic|address|email|telephone)"/
  const forbidden = never.exec(facts) ?? /runtimeguru/i.exec(facts)
  if (forbidden) say(`its facts have ${forbidden[0]}`)

  const names = graph.map((thing) => thing['@id'])
  if (new Set(names).size !== names.length) say('two things have the same @id')
  for (const [, name] of facts.matchAll(/\{"@id":"(.*?)"\}/g))
    if (!names.includes(name!)) say(`its facts lead to ${name}, which is not there`)

  const [website, maker] = [...of('WebSite'), ...of('Person')]
  if (website?.name !== 'Grabmux' || !text.includes(`Made by ${String(maker?.name)}`))
    say('its facts do not name the website and its maker')
  for (const thing of graph.filter(({ sameAs }) => sameAs))
    for (const other of thing.sameAs as string[])
      if (!addresses.includes(other)) say(`its facts name ${other}, and no link leads there`)
  for (const { image } of graph.filter((thing) => thing.image))
    if (!existsSync(path.join(out, String(image).replace(ADDRESS, ''))))
      say(`the picture ${String(image)} in its facts is missing`)
  const [page] = of('WebPage', 'AboutPage')
  if (page?.url !== url || page.name !== title || page.description !== description)
    say('its facts describe another page')
  if ((page?.dateModified ?? '') !== day) say(`its facts say another day than the page, ${day}`)

  const [way] = of('BreadcrumbList') as unknown as { itemListElement: { name: string }[] }[]
  const [guide] = of('TechArticle')
  if (Boolean(guide) !== Boolean(written)) say('its facts and its text differ on its author')
  if (guide && (guide.datePublished !== written || guide.dateModified !== day))
    say(`its facts name other days than the page, ${written} and ${day}`)
  if (Boolean(way) !== Boolean(shownWay)) say('its facts show another way than the page')
  for (const { name } of way?.itemListElement ?? [])
    if (!(shownWay + heading).includes(name)) say(`the page does not show "${name}" on the way`)

  const apps = of('SoftwareApplication', 'MobileApplication')
  const published = ['/', '/download'].includes(address) ? [newest, android].filter(Boolean) : []
  if (apps.length !== published.length) say(`its facts describe ${apps.length} apps`)
  for (const [place, app] of apps.entries()) {
    const { version, url: file } = published[place] ?? {}
    if (app.softwareVersion !== version || app.downloadUrl !== file)
      say(`its facts name version ${String(app.softwareVersion)}`)
    if ((app.offers as { price: number }).price !== 0) say('its facts name a price')
    for (const fact of [app.fileSize, app.operatingSystem, app.name])
      if (!text.includes(String(fact))) say(`its facts say "${String(fact)}", its text does not`)
  }
  return problems
}

test('no box of a table is empty', () => {
  const empty = pages.flatMap(({ address, html }) =>
    [...html.matchAll(/<(t[dh])\b[^>]*>(.*?)<\/\1>/gs)]
      .filter(([, , inside = '']) => !/[\p{L}\p{N}]/u.test(inside.replace(/<[^>]*>/g, '')))
      .map(() => address),
  )
  expect(empty).toEqual([])
})

test('every page tells search engines what they need', async ({ page }) => {
  const read = await page.evaluate(
    (all) =>
      all.map(({ address, html }) => {
        const site = new DOMParser().parseFromString(html, 'text/html')
        const content = (name: string) =>
          site
            .querySelector(`meta[name="${name}"], meta[property="${name}"]`)
            ?.getAttribute('content') ?? ''
        const facts = [...site.querySelectorAll('script[type="application/ld+json"]')].map(
          (script) => script.textContent,
        )
        // The facts are code in the page, so they would always find themselves in its text.
        for (const code of site.querySelectorAll('script, style')) code.remove()
        const shownText = site.body.textContent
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
          text: shownText,
          written: site.querySelector('.about-guide time')?.getAttribute('datetime') ?? '',
          day: /Published by|Last changed on/.test(shownText)
            ? ([...site.querySelectorAll('main time')].at(-1)?.getAttribute('datetime') ?? 'none')
            : '',
          addresses: [...site.querySelectorAll('a[href^="https:"]')].map((link) =>
            link.getAttribute('href')!,
          ),
          way: site.querySelector('main nav[aria-label="Where you are"]')?.textContent ?? '',
          heading: site.querySelector('h1')?.textContent ?? '',
          facts,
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
    if (one.address !== '/' && sources < 2) say('fewer than two other pages name it in their text')

    if (one.facts.length === 1) found.push(...problemsOf(one.facts[0]!, one, address))
    else say(`it has ${one.facts.length} lists of facts`)
  }
  // GitHub also builds the pages with older releases, where not all of KNOWN can be found.
  expect(found.filter((problem) => !KNOWN.includes(problem))).toEqual([])
})

test('the versions are there for the next build, and search engines leave them out', async ({
  request,
}) => {
  const answer = await request.get('/releases.json')
  expect(answer.headers()).toMatchObject({ 'x-robots-tag': 'noindex' })
  expect(await answer.json()).toMatchObject({ newest, android })
})
