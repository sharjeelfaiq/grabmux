import { SITE_IDS, SITES } from '@shared/facts/sites/sites'
import { brokenText, SITE_FACTS, triedText } from '@shared/facts/sites/site-list'
import { TextPage } from '@/components/rows'
import { SettingLine } from '@/components/settings/line'
import { UntestedSearch } from '@/components/untested-search'

export function SitesPage() {
  return (
    <TextPage title="Which sites work">
      <div className="-mx-3">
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
      </div>
      <UntestedSearch />
    </TextPage>
  )
}
