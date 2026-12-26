import { SITES, type KnownSite } from '@app/sites'
import { brokenText, SITE_FACTS, triedText } from '@app/site-list'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, TextLink, TextPage } from '@/components/parts'
import { android, newest, pageMetadata, PUBLISHED_SITES, shownSites } from '@/lib/site'

export const metadata = pageMetadata({
  path: '/sites',
  title: 'Which sites Grabmux works with, and what it saves there',
  description:
    'What Grabmux can save from each site and what it cannot, whether a sign-in is needed, and when it was last tried on a PC and on a phone.',
})

const stateOn = (system: 'windows' | 'android', site: KnownSite, version: string) => {
  const sites: readonly KnownSite[] = PUBLISHED_SITES[system]
  return sites.includes(site) ? triedText(site, system) : `Not in version ${version}.`
}

export default function SitesPage() {
  return (
    <Page path="/sites">
      <TextPage
        title="Which sites work"
        intro={
          <p>
            A site can change at any time. The day of our last try is with each one. Download only
            videos you own or have permission to save.
          </p>
        }
      >
        {shownSites.length > 1 && (
          <nav aria-label="Sites" className="mb-12 flex flex-wrap gap-2">
            {shownSites.map((site) => (
              <a
                key={site}
                href={`#${site}`}
                className="rounded-md bg-muted px-4 py-2.5 text-[16px] font-semibold hover:bg-muted-hover"
              >
                {SITES[site]}
              </a>
            ))}
          </nav>
        )}
        <Rows>
          {shownSites.map((site) => {
            const { works, not, signIn } = SITE_FACTS[site]
            const broken = brokenText(site)
            return (
              <Row key={site} id={site} name={SITES[site]}>
                {broken && <p className="rounded-lg bg-muted px-5 py-4 font-semibold">{broken}</p>}
                <div className="grid gap-x-10 gap-y-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-1.5 font-semibold">Works</p>
                    <Bullets>
                      {works.map((one) => (
                        <li key={one}>{one}</li>
                      ))}
                    </Bullets>
                  </div>
                  <div>
                    <p className="mb-1.5 font-semibold">Does not work</p>
                    <Bullets>
                      {not.map((one) => (
                        <li key={one}>{one}</li>
                      ))}
                    </Bullets>
                  </div>
                </div>
                <p>Sign-in: {signIn}</p>
                <p className="text-muted-foreground">
                  Windows: {stateOn('windows', site, newest.version)}
                  {android && ` Android: ${stateOn('android', site, android.version)}`}
                </p>
              </Row>
            )
          })}
          <Row name="Something does not work?">
            <p>
              <TextLink href="/help">The help</TextLink> explains every message of Grabmux.
              {shownSites.length > 1
                ? ' Grabmux does not belong to any of these sites, and none of them has approved it.'
                : ''}
            </p>
          </Row>
        </Rows>
      </TextPage>
    </Page>
  )
}
