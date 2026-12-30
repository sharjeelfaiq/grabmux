import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/facts/sites/site-list'
import { TextPage } from './text-page'
import { Block } from '@/ui/rows/block'
import { SettingLine } from '@/ui/rows/line'
import { UntestedSearch } from '@/features/search/untested-search'

export function SitesPage() {
  return (
    <TextPage title="Which sites work">
      <Block>
        {SITE_IDS.map((site) => {
          const { works, not, signIn } = SITE_FACTS[site]
          const broken = brokenText(site)
          return (
            <SettingLine key={site} name={SITES[site]} value={broken ? 'Problem now' : undefined}>
              {broken && <p className="text-destructive">{broken}</p>}
              <p>Works: {works.join(', ')}.</p>
              <p>Does not work: {not.join(', ')}.</p>
              <p>Sign-in: {signIn}</p>
              <p className="text-muted-foreground">{triedText(site, 'windows')}</p>
            </SettingLine>
          )
        })}
      </Block>
      <UntestedSearch />
    </TextPage>
  )
}
