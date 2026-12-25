import { SITE_IDS, SITES } from '@app/sites'
import { brokenText, SITE_FACTS, triedText } from '@app/site-list'
import { Page } from '@/components/page'
import { Bullets, Row, Rows, TextLink, TextPage } from '@/components/parts'
import { android, hasSites, pageMetadata } from '@/lib/site'

export const metadata = pageMetadata({
  path: '/sites',
  title: 'Which sites Grabmux works with, and what it saves there',
  description:
    'What Grabmux can save from each site and what it cannot, whether a sign-in is needed, and when it was last tried on a PC and on a phone.',
})

/** Only what the published version can do. */
const shown = hasSites ? SITE_IDS : (['youtube'] as const)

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
        <Rows>
          {shown.map((site) => {
            const { works, not, signIn } = SITE_FACTS[site]
            const broken = brokenText(site)
            return (
              <Row key={site} name={SITES[site]}>
                {broken && <p className="border-l-4 border-destructive pl-4">{broken}</p>}
                <p>Works:</p>
                <Bullets>
                  {works.map((one) => (
                    <li key={one}>{one}</li>
                  ))}
                </Bullets>
                <p>Does not work:</p>
                <Bullets>
                  {not.map((one) => (
                    <li key={one}>{one}</li>
                  ))}
                </Bullets>
                <p>Sign-in: {signIn}</p>
                <p className="text-muted-foreground">
                  Windows: {triedText(site, 'windows')}
                  {android && ` Android: ${triedText(site, 'android')}`}
                </p>
              </Row>
            )
          })}
          <Row name="Something does not work?">
            <p>
              <TextLink href="/help">The help</TextLink> explains every message of Grabmux.
              {hasSites
                ? ' Grabmux does not belong to any of these sites, and none of them has approved it.'
                : ''}
            </p>
          </Row>
        </Rows>
      </TextPage>
    </Page>
  )
}
