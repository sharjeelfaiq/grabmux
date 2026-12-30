import { formatBytes } from '@app/common/format-bytes'
import type { AppFile } from '@/lib/releases'
import {
  addressOf,
  android,
  APP_NAME,
  DESCRIPTION,
  MAKER,
  newest,
  OLDEST_ANDROID,
  PROJECT,
  type PageFacts,
} from '@/lib/site'
import { wayTo } from '@/lib/way'

/**
 * What a page tells search engines about itself, in the words of schema.org (GM-385 to GM-389). It
 * says nothing that the website does not show. There is no rating, because there are no reviews, and
 * no company, because one person makes Grabmux.
 */

/** The same thing has the same name on every page. That joins what the pages say about it. */
const nameOf = (thing: string) => `${addressOf('/')}/#${thing}`
const the = (thing: string) => ({ '@id': nameOf(thing) })
const idOn = (path: string, thing: string) => new URL(`${path}#${thing}`, addressOf('/')).href

const ENGLISH = 'en'
const LOGO = addressOf('/apple-icon.png')
const website = {
  '@type': 'WebSite',
  '@id': nameOf('website'),
  name: APP_NAME,
  url: addressOf('/'),
  inLanguage: ENGLISH,
  image: LOGO,
  sameAs: [PROJECT],
  publisher: the('maker'),
}
const maker = {
  '@type': 'Person',
  '@id': nameOf('maker'),
  name: MAKER.name,
  url: addressOf('/about'),
}
/** Only the page about the maker leads to GitHub, so only that one names it. */
const makerOn = (path: string) =>
  path === '/about' ? { ...maker, sameAs: [MAKER.address] } : maker

const appFacts = (id: string, type: string, operatingSystem: string, app: AppFile) => ({
  '@type': type,
  '@id': nameOf(id),
  name: APP_NAME,
  description: DESCRIPTION,
  url: addressOf('/download'),
  image: LOGO,
  applicationCategory: 'MultimediaApplication',
  operatingSystem,
  softwareVersion: app.version,
  fileSize: formatBytes(app.bytes),
  downloadUrl: app.url,
  license: 'https://www.gnu.org/licenses/gpl-3.0.html',
  offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
  author: the('maker'),
  sameAs: [PROJECT],
})
/** Each published app has its own version and file. */
const apps = [
  appFacts('windows', 'SoftwareApplication', 'Windows 11', newest),
  appFacts('android', 'MobileApplication', `Android ${OLDEST_ANDROID} or newer`, android),
]

/** The way that components/way.tsx shows above the heading. */
const breadcrumbs = (path: string, heading: string) => ({
  '@type': 'BreadcrumbList',
  '@id': idOn(path, 'way'),
  itemListElement: [
    ...wayTo(path).map((above) => ({ name: above.name, item: addressOf(above.path) })),
    { name: heading },
  ].map((place, index) => ({ '@type': 'ListItem', position: index + 1, ...place })),
})

/** These pages offer both apps, so they describe them. */
const WITH_APPS = ['/', '/download']

interface Days {
  /** The days of its text, only where the page shows them. A guide has an author, a legal page has none. */
  written?: string | undefined
  changed?: string | undefined
}

export function factsOfPage({
  path,
  title,
  description,
  heading = title,
  written,
  changed,
}: PageFacts & Days) {
  const shown = WITH_APPS.includes(path) ? apps : []
  const way = wayTo(path).length > 0 ? [breadcrumbs(path, heading)] : []
  const page = {
    '@type': path === '/about' ? 'AboutPage' : 'WebPage',
    '@id': idOn(path, 'page'),
    url: addressOf(path),
    name: title,
    description,
    inLanguage: ENGLISH,
    isPartOf: the('website'),
    ...((changed ?? written) && { dateModified: changed ?? written }),
    ...(path === '/about' && { mainEntity: the('maker') }),
    ...(written && { mainEntity: { '@id': idOn(path, 'guide') } }),
    ...(way[0] && { breadcrumb: { '@id': way[0]['@id'] } }),
    ...(shown.length > 0 && { about: shown.map((app) => ({ '@id': app['@id'] })) }),
  }
  const guide = written && {
    '@type': 'TechArticle',
    '@id': idOn(path, 'guide'),
    headline: heading,
    description,
    inLanguage: ENGLISH,
    author: the('maker'),
    publisher: the('maker'),
    datePublished: written,
    dateModified: changed ?? written,
    mainEntityOfPage: { '@id': page['@id'] },
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [website, makerOn(path), page, ...(guide ? [guide] : []), ...way, ...shown],
  }
}
