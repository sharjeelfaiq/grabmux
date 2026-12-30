import { DocsPage, placeName, SeeAlso } from '@/components/docs-page'
import { TellUs } from '@/components/tell-us'
import { ANSWERS, GROUPS, PROBLEMS, textOf } from '@/content/problems'
import { pageMetadata } from '@/lib/site'

const PAGE = {
  path: '/docs/messages',
  title: 'What the messages of Grabmux mean, and what you can do',
  description:
    'Every message that Grabmux can show when a video is not saved, sorted by its cause. Each one leads to what it means and what you can do then.',
  heading: 'What the messages mean',
}
export const metadata = pageMetadata(PAGE)

const groups = Object.keys(GROUPS) as (keyof typeof GROUPS)[]

/** Every message of the published apps, by its title. */
export default function MessagesPage() {
  return (
    <DocsPage {...PAGE} headings={groups.map((group) => GROUPS[group])}>
      <article>
        <h1>{PAGE.heading}</h1>
        <p className="lead">
          Look for the title that Grabmux shows. The page behind it says what to do.
        </p>
        <p>
          If a site has a problem for everyone, Grabmux and this website say so at the top. Then
          nothing is wrong with your device.
        </p>
        {groups.map((group) => (
          <section key={group}>
            <h2 id={placeName(GROUPS[group])}>{GROUPS[group]}</h2>
            <ul className="links">
              {PROBLEMS.filter((kind) => ANSWERS[kind].group === group).map((kind) => (
                <li key={kind}>
                  <a href={`/help/${kind}`}>{textOf(kind).title}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <SeeAlso
          pages={[
            { path: '/docs/keep-it-up-to-date', name: 'Keep Grabmux up to date' },
            { path: '/sites', name: 'Which sites work' },
          ]}
        />
        <footer className="about-guide">
          <p>
            Is your message not here? <TellUs verb="Ask" />
          </p>
        </footer>
      </article>
    </DocsPage>
  )
}
