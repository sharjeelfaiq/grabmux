import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/facts/sites/site-list'
import { PageLayout } from '../features/app/page-layout'
import { Rows } from '../ui/rows/group'
import { SettingLine } from '../ui/rows/line'
import { UntestedSearch } from '../features/search/untested-search'
import { Text } from '../ui/text'

export function SitesPage() {
  return (
    <PageLayout title="Which sites work">
      <Rows>
        {SITE_IDS.map((site) => {
          const { works, not, signIn } = SITE_FACTS[site]
          const broken = brokenText(site)
          return (
            <SettingLine key={site} name={SITES[site]} value={broken ? 'Problem now' : undefined}>
              {broken && <Text tone="error">{broken}</Text>}
              <Text>Works: {works.join(', ')}.</Text>
              <Text>Does not work: {not.join(', ')}.</Text>
              <Text>Sign-in: {signIn}</Text>
              <Text tone="muted">{triedText(site, 'android')}</Text>
            </SettingLine>
          )
        })}
      </Rows>
      <UntestedSearch />
    </PageLayout>
  )
}
