import { SITE_IDS, SITES } from '@shared/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/site-list'
import { useAppStore } from '@shared/ui/app-store'
import { Row, Rows, TextPage } from '@/components/rows'
import { Button } from '@/components/ui/button'
import { UntestedSearch } from '@/components/untested-search'

export function SitesPage() {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <TextPage
      title="Which sites work"
      before={
        <Button autoFocus className="mb-3" onClick={() => openPage('settings')}>
          Back to Settings
        </Button>
      }
    >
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
