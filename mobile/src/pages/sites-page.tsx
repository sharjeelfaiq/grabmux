import { SITE_IDS, SITES } from '@shared/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/site-list'
import { PageLayout } from '../components/page-layout'
import { Row } from '../components/rows'
import { UntestedSearch } from '../components/untested-search'
import { Lines } from '../ui/layout'
import { Text } from '../ui/text'

export function SitesPage() {
  return (
    <PageLayout title="Which sites work">
      <Lines>
        {SITE_IDS.map((site) => {
          const { works, not, signIn } = SITE_FACTS[site]
          const broken = brokenText(site)
          return (
            <Row key={site} name={SITES[site]}>
              {broken && <Text tone="error">{broken}</Text>}
              <Text>Works: {works.join(', ')}.</Text>
              <Text>Does not work: {not.join(', ')}.</Text>
              <Text>Sign-in: {signIn}</Text>
              <Text tone="muted">{triedText(site, 'android')}</Text>
            </Row>
          )
        })}
        <UntestedSearch />
      </Lines>
    </PageLayout>
  )
}
