import { SITES, type KnownSite } from '@app/facts/sites/sites'
import { brokenText, triedText } from '@app/facts/sites/site-list'
import { DocsPage, SeeAlso } from '@/components/docs-page'
import { Know, Only } from '@/components/guide-parts'
import { Heading, OnThisPage } from '@/components/on-this-page'
import { Bullets, TextLink } from '@/components/parts'
import { SiteTable } from '@/components/site-table'
import { placesOf } from '@/lib/place-name'
import { android, has, newest, pageMetadata, PUBLISHED_SITES, shownSites } from '@/lib/site'
import { factsOf, missingOnPhone } from '@/lib/site-facts'

const PAGE = {
  path: '/sites',
  title: 'Which sites Grabmux works with, and what it saves there',
  description:
    'What Grabmux can save from each site and what it cannot, whether a sign-in is needed, and when it was last tried on a PC and on a phone.',
  heading: 'Which sites work',
}
export const metadata = pageMetadata(PAGE)

const stateOn = (system: 'windows' | 'android', site: KnownSite, version: string) =>
  PUBLISHED_SITES[system].includes(site) ? triedText(site, system) : `Not in version ${version}.`

const List = ({ name, all }: { name: string; all: string[] }) => (
  <div>
    <h3>{name}</h3>
    <Bullets>
      {all.map((one) => (
        <li key={one}>{one}</li>
      ))}
    </Bullets>
  </div>
)

const OTHERS = 'Your site is not here?'
const PLACES = [
  ...shownSites.map((site) => ({ id: site, name: SITES[site] })),
  ...placesOf([OTHERS]),
]

export default function SitesPage() {
  return (
    <DocsPage {...PAGE} headings={PLACES.map(({ name }) => name)}>
      <article>
        <h1>{PAGE.heading}</h1>
        <OnThisPage places={PLACES} isAtSide />
        <p className="lead">
          A site can change at any time. The day of our last try is with each one.
        </p>
        <SiteTable />
        {shownSites.map((site) => {
          const { works, not, signIn } = factsOf(site)
          const broken = brokenText(site)
          return (
            <section key={site}>
              <h2 id={site}>{SITES[site]}</h2>
              {broken && (
                <Know>
                  <p>
                    <b>{broken}</b>
                  </p>
                </Know>
              )}
              <div className="works">
                <List name="Works" all={works} />
                <List name="Does not work" all={not} />
              </div>
              <p>Sign-in: {signIn}</p>
              <p className="soft">
                Windows: {stateOn('windows', site, newest.version)} Android:{' '}
                {stateOn('android', site, android.version)}
                {missingOnPhone(site)}
              </p>
            </section>
          )
        })}
        <section>
          <Heading>{OTHERS}</Heading>
          {has('untested') && (
            <p>
              Paste its link anyway. Grabmux can{' '}
              <TextLink href="/docs/untested-sites">try sites that nobody has tested</TextLink>.
              <Only of="untested" />
            </p>
          )}
          <Know>
            <p>
              <b>Download only videos you own or have permission to save.</b> Grabmux does not
              belong to any of these sites, and none of them has approved it.
            </p>
          </Know>
        </section>
        <SeeAlso
          pages={[
            { path: '/docs/messages', name: 'What the messages mean' },
            { path: '/docs/sign-in-to-a-site', name: 'Add a sign-in for a site' },
          ]}
        />
      </article>
    </DocsPage>
  )
}
