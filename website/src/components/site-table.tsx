import { brokenText } from '@app/facts/sites/site-list'
import { hasSignIn, isMusic, SITES, type KnownSite } from '@app/facts/sites/sites'
import { shownSites } from '@/lib/site'
import { factsOf } from '@/lib/site-facts'

const yesOrNo = (is: boolean) => (is ? 'Yes' : 'No')

/** The short answer for one site, from the list that the apps show too. */
const answersFor = (site: KnownSite) => [
  yesOrNo(!isMusic(site)),
  yesOrNo(isMusic(site) || factsOf(site).works.some((one) => one.startsWith('Only the sound'))),
  hasSignIn(site) ? 'Optional' : 'No',
]

/** All sites at a glance. Each name leads to what works there. */
export function SiteTable() {
  return (
    <table className="glance">
      <caption className="sr-only">What Grabmux saves from each site</caption>
      <thead>
        <tr>
          {['Site', 'Video', 'Sound only', 'Sign-in'].map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {shownSites.map((site) => (
          <tr key={site}>
            <th scope="row">
              <a href={`#${site}`}>{SITES[site]}</a>
              {brokenText(site) && <small>Known problem</small>}
            </th>
            {answersFor(site).map((answer, place) => (
              <td key={place}>{answer}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
