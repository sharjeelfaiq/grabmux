import { Bullets, Row, TextLink } from '@/components/parts'

/** The part of the privacy page about counting visits. docs/website.md says how it is switched on. */
export function VisitsRow() {
  return (
    <Row name="Counting visits" id="visits">
      <p>
        The website asks once whether Google Analytics may count your visits. Before you choose
        “Allow”, nothing is loaded from Google, no cookie is set and nothing is sent. The same holds
        after “No thanks”. If your browser sends Global Privacy Control, the website does not ask
        and counts nothing.
      </p>
      <p>After “Allow”, Google receives:</p>
      <Bullets>
        <li>which pages of this website you open, when and for how long</li>
        <li>the name of the website that led you here, without the page</li>
        <li>that you press the download of the Windows or the Android app</li>
        <li>
          your IP address and what your browser says about itself, such as its language and the size
          of the screen. Google works out your city and country, and says that it does not keep the
          address
        </li>
      </Bullets>
      <p>
        What you type into “Open in Grabmux” or into the search is never part of it. Signals for
        advertising and personalised advertising are off. Two cookies, “_ga” and one that begins
        with “_ga_”, let Google recognise your browser for up to six months. Google keeps the single
        events for two months. See{' '}
        <TextLink href="https://policies.google.com/privacy">its privacy policy</TextLink> and{' '}
        <TextLink href="https://policies.google.com/technologies/partner-sites">
          how it uses data from websites
        </TextLink>
        .
      </p>
      <p>
        “Cookie choice” at the bottom of the page changes your answer at any time. When you take it
        back, both cookies are removed. The answer itself is kept only in your browser.
      </p>
    </Row>
  )
}
