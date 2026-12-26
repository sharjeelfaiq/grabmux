import { SITE_IDS, SITES } from '@shared/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/site-list'
import { Row, Rows, TextPage } from '@/components/rows'
import { UntestedSearch } from '@/components/untested-search'

export function SitesPage() {
  return (
    <TextPage title="Which sites work">
      <Rows>
        {SITE_IDS.map((site) => {
          const { works, not, signIn } = SITE_FACTS[site]
          const broken = brokenText(site)
          return (
            <Row key={site} name={SITES[site]}>
              {broken && <p className="text-destructive">{broken}</p>}
              <p>Works: {works.join(', ')}.</p>
              <p>Does not work: {not.join(', ')}.</p>
              <p>Sign-in: {signIn}</p>
              <p className="text-muted-foreground">{triedText(site, 'windows')}</p>
            </Row>
          )
        })}
        <UntestedSearch />
      </Rows>
    </TextPage>
  )
}
