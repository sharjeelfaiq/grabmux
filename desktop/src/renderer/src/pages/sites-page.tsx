import { SITE_IDS, SITES } from '@shared/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/site-list'
import { useAppStore } from '@shared/ui/app-store'
import { PageLayout } from '@/components/page-layout'
import { Row, Rows } from '@/components/rows'
import { Button } from '@/components/ui/button'

export function SitesPage() {
  const openPage = useAppStore((state) => state.openPage)
  return (
    <PageLayout
      title="Which sites work"
      before={
        <Button
          variant="link"
          autoFocus
          className="mb-1 -ml-2"
          onClick={() => openPage('settings')}
        >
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
      </Rows>
    </PageLayout>
  )
}
